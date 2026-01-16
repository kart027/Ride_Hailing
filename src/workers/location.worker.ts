import { Driver } from '../models';
import redisClient from '../config/redis';
import { Op } from 'sequelize';

// Optional New Relic
let newrelic: any = null;
try { newrelic = require('newrelic'); } catch (e) { }

const STREAM_KEY = 'driver:locations:stream';
const CONSUMER_GROUP = 'location_group';
const CONSUMER_NAME = `worker_${process.pid}`;
const BATCH_SIZE = 100;
const BATCH_TIMEOUT_MS = 1000; // 1 second

interface LocationUpdate {
    driverId: string;
    latitude: number;
    longitude: number;
    timestamp: number;
}

export class LocationWorker {
    private isRunning = false;
    private buffer: LocationUpdate[] = [];
    private flushTimer: NodeJS.Timeout | null = null;
    private processingMessageIds: string[] = [];

    async start() {
        if (this.isRunning) return;
        this.isRunning = true;

        console.log('👷 Location Worker starting...');

        try {
            // Create consumer group if it doesn't exist
            try {
                await redisClient.xGroupCreate(STREAM_KEY, CONSUMER_GROUP, '$', { MKSTREAM: true });
                console.log('Created consumer group:', CONSUMER_GROUP);
            } catch (err: any) {
                if (!err.message.includes('BUSYGROUP')) {
                    throw err;
                }
            }

            // Start consuming loop
            this.consumeLoop();

            // Start flush timer to ensure low-volume streams are still persisted
            this.startFlushTimer();

        } catch (error) {
            console.error('Failed to start Location Worker:', error);
        }
    }

    private async consumeLoop() {
        while (this.isRunning) {
            try {
                // Read from stream
                // XREADGROUP GROUP group consumer [COUNT count] [BLOCK milliseconds] STREAMS key id
                const response = await redisClient.xReadGroup(
                    redisClient.commandOptions({ isolated: true }),
                    CONSUMER_GROUP,
                    CONSUMER_NAME,
                    [
                        {
                            key: STREAM_KEY,
                            id: '>' // New messages
                        }
                    ],
                    {
                        COUNT: BATCH_SIZE,
                        BLOCK: 5000 // Wait up to 5s if empty
                    }
                );

                if (response && response.length > 0) {
                    const streamResult = response[0]; // { key, messages }
                    const messages = streamResult.messages;

                    if (messages.length > 0) {
                        this.processMessages(messages);
                    }
                }

            } catch (error) {
                console.error('Error in location worker loop:', error);
                // Backoff slightly on error
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }
    }

    private processMessages(messages: any[]) {
        for (const msg of messages) {
            const id = msg.id;
            const messageData = msg.message;

            // messageData is like { driverId: '...', lat: '...', lng: '...', ts: '...' }
            this.buffer.push({
                driverId: messageData.driverId,
                latitude: parseFloat(messageData.lat),
                longitude: parseFloat(messageData.lng),
                timestamp: parseInt(messageData.ts)
            });

            this.processingMessageIds.push(id);
        }

        // If buffer fills up, flush immediately
        if (this.buffer.length >= BATCH_SIZE) {
            this.flush();
        }
    }

    private startFlushTimer() {
        if (this.flushTimer) clearInterval(this.flushTimer);
        this.flushTimer = setInterval(() => {
            if (this.buffer.length > 0) {
                this.flush();
            }
        }, BATCH_TIMEOUT_MS);
    }

    private async flush() {
        if (this.buffer.length === 0) return;

        // Copy buffer and reset
        const updatesToFlush = [...this.buffer];
        const messageIdsToAck = [...this.processingMessageIds];

        this.buffer = [];
        this.processingMessageIds = [];

        const startTime = Date.now();

        try {
            // Bulk update strategy:
            // Since we updating specific rows with different values, standard efficient SQL is:
            // UPDATE ... FROM (VALUES ...) 
            // Sequelize doesn't support bulkUpdate with different values nicely out of the box for Postgres without repeated queries or custom query.
            // For simplicity and "good enough" performance for 100 items, we can use Promise.all or a custom raw query.
            // A custom raw query is BEST for high scale.

            // Constructing a raw update query for Postgres
            // UPDATE drivers AS d SET
            //    current_location_lat = v.lat,
            //    current_location_lng = v.lng,
            //    current_location_updated_at = TO_TIMESTAMP(v.ts / 1000)
            // FROM (VALUES
            //    ('uuid1', 1.0, 1.0, 1234567890),
            //    ('uuid2', 2.0, 2.0, 1234567890)
            // ) AS v(id, lat, lng, ts)
            // WHERE d.id = v.id::uuid;

            const values = updatesToFlush.map(u =>
                `('${u.driverId}', ${u.latitude}, ${u.longitude}, ${u.timestamp})`
            ).join(',');

            const query = `
                UPDATE drivers AS d 
                SET 
                    current_location_lat = v.lat, 
                    current_location_lng = v.lng, 
                    current_location_updated_at = to_timestamp(v.ts / 1000.0)
                FROM (VALUES ${values}) AS v(id, lat, lng, ts) 
                WHERE d.id = CAST(v.id AS UUID)
            `;

            // Execute raw query
            // We need access to sequelize instance. 
            // Importing Driver model gives us Model, but for raw query we assume sequelize instance is available in config/database
            const sequelizeInstance = require('../config/database').default;

            await sequelizeInstance.query(query);

            // ACK messages
            if (messageIdsToAck.length > 0) {
                await redisClient.xAck(STREAM_KEY, CONSUMER_GROUP, messageIdsToAck);
                // Optional: XDEL to keep stream small, but usually we let maxlen handle it
            }

            const duration = Date.now() - startTime;
            console.log(`✅ Flushed ${updatesToFlush.length} locations in ${duration}ms`);

            if (newrelic) {
                newrelic.recordMetric('Custom/Worker/FlushSize', updatesToFlush.length);
                newrelic.recordMetric('Custom/Worker/FlushTimeMs', duration);
            }

        } catch (error) {
            console.error('Failed to flush location batch:', error);
            // In a real system, we might want to retry or put these in a dead-letter queue.
            // For now, they are lost from DB but remain in Redis Stream as unacknowledged (PEL),
            // so a restart would process them again if we implemented correct recovery (reclaiming pending messages).
        }
    }

    async stop() {
        this.isRunning = false;
        if (this.flushTimer) {
            clearInterval(this.flushTimer);
            this.flushTimer = null;
        }
        // Flush remaining
        await this.flush();
    }
}

export const locationWorker = new LocationWorker();
