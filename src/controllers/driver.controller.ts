import { Request, Response } from 'express';
import redisClient from '../config/redis';
import { Driver, User, Ride, Trip, RideStatus } from '../models';
import { DriverStatus } from '../models';
import notificationService from '../services/notification.service';

// Optional New Relic
let newrelic: any = null;
try { newrelic = require('newrelic'); } catch (e) { }

const REDIS_DRIVERS_KEY = 'drivers:locations';
const LOCATION_TTL = 300; // 5 minutes

/**
 * Get active ride for the logged-in driver
 */
export const getActiveDriverRide = async (req: Request, res: Response) => {
    try {
        const userId = req.user!.userId;

        // Find driver by userId
        const driver = await Driver.findOne({ where: { userId } });

        if (!driver) {
            return res.status(404).json({ error: 'Driver not found' });
        }

        // Find active ride
        const activeRide = await Ride.findOne({
            where: {
                driverId: driver.id,
                status: [RideStatus.ASSIGNED, RideStatus.IN_PROGRESS],
            },
            include: [
                {
                    model: User,
                    as: 'rider',
                },
                {
                    model: Trip,
                    as: 'trip', // Include trip details to get tripId
                },
            ],
            order: [['createdAt', 'DESC']],
        });

        if (!activeRide) {
            return res.json({ data: null });
        }

        res.json({ data: activeRide });
    } catch (error: any) {
        console.error('Get active driver ride error:', error);
        res.status(500).json({ error: 'Failed to fetch active ride' });
    }
};

export const updateLocation = async (req: Request, res: Response) => {
    const startTime = Date.now();

    try {
        const { id: driverId } = req.params;
        const { latitude, longitude } = req.body;

        // Verify driver belongs to user
        // OPTIMIZATION: In a super high-throughput system, we might cache this mapping in Redis too
        // to avoid ANY DB reads on this path. For now, we keep specific lookups or rely on JWT claims.
        // Assuming req.user.userId is valid from middleware.

        // Fast path: trust the token claims if we want extreme speed, 
        // but let's keep the check for correctness as per strict requirements,
        // or better: Cache the driver ID lookup

        const driverKey = `driver:${driverId}:info`;
        let driverUserId = await redisClient.hGet(driverKey, 'userId');

        if (!driverUserId) {
            const driver = await Driver.findByPk(driverId, { attributes: ['userId'] });
            if (!driver) {
                return res.status(404).json({ error: 'Driver not found' });
            }
            driverUserId = driver.userId;
            await redisClient.hSet(driverKey, { userId: driver.userId });
            await redisClient.expire(driverKey, 3600); // 1 hour cache
        }

        if (driverUserId !== req.user!.userId) {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        const timestamp = Date.now();

        // PIPELINE: Execute all Redis commands in one round-trip
        // 1. GEOADD: Update spatial index for matching
        // 2. SET: Update volatile location key (for single lookup)
        // 3. XADD: Add to stream for async DB persistence

        const pipeline = redisClient.multi();

        // 1. Geo Index
        pipeline.geoAdd(REDIS_DRIVERS_KEY, {
            longitude,
            latitude,
            member: driverId,
        });

        // 2. Volatile Cache (TTL 5 mins)
        pipeline.setEx(
            `driver:${driverId}:location`,
            LOCATION_TTL,
            JSON.stringify({ latitude, longitude, timestamp })
        );

        // 3. Stream for Persistence
        // XADD key MAXLEN ~ 1000000 * params
        // We use ~ to allow approximate trimming which is more efficient
        pipeline.xAdd(
            'driver:locations:stream',
            '*', // Auto-generate ID (timestamp-seq)
            {
                driverId: driverId,
                lat: latitude.toString(),
                lng: longitude.toString(),
                ts: timestamp.toString()
            }
        );

        // Trim stream size to prevent memory explosion if worker dies (cap at 1M events)
        // Usually done as part of XADD with MAXLEN but node-redis interface might vary, doing explicit or relying on ops policy.
        // multi.xAdd options often support MAXLEN. Let's stick to standard add for now.

        await pipeline.exec();

        const duration = Date.now() - startTime;
        if (newrelic) {
            newrelic.recordMetric('Custom/API/UpdateLocation/LatencyMs', duration);
        }

        res.json({
            success: true,
            message: 'Location updated',
        });
    } catch (error) {
        console.error('Update location error:', error);
        res.status(500).json({ error: 'Failed to update location' });
    }
};

export const acceptRide = async (req: Request, res: Response) => {
    try {
        const { id: driverId } = req.params;
        const { rideId } = req.body;

        // Verify driver belongs to user
        const driver = await Driver.findByPk(driverId);

        if (!driver) {
            return res.status(404).json({ error: 'Driver not found' });
        }

        if (driver.userId !== req.user!.userId) {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        // Check availability of Redis offer (First check)
        const offerKey = `ride:${rideId}:offer`;
        const offerData = await redisClient.get(offerKey);

        if (!offerData) {
            return res.status(410).json({ error: 'This ride has already been taken or expired.' });
        }

        const offer = JSON.parse(offerData);
        // We no longer check offer.driverId === driverId because it's an OPEN offer

        // Get ride details
        const RideModel = require('../models').Ride;
        const ride = await RideModel.findByPk(rideId, {
            include: [{ model: User, as: 'rider' }],
        });

        if (!ride) {
            return res.status(404).json({ error: 'Ride not found' });
        }

        if (ride.status !== 'PENDING') {
            return res.status(400).json({ error: 'This ride is no longer available.' });
        }

        // Atomically assign ride and update statuses using SERIALIZABLE transaction or explicit locking
        const sequelizeInstance = require('../config/database').default;

        try {
            await sequelizeInstance.transaction(async (t: any) => {
                // LOCK the ride record to prevent race conditions
                const lockedRide = await RideModel.findOne({
                    where: { id: rideId, status: RideStatus.PENDING },
                    lock: t.LOCK.UPDATE, // Row-level lock
                    transaction: t,
                });

                if (!lockedRide) {
                    throw new Error('RIDE_TAKEN');
                }

                // Assign to this driver
                await RideModel.update({
                    driverId,
                    status: RideStatus.ASSIGNED,
                    assignedAt: new Date(),
                }, {
                    where: { id: rideId },
                    transaction: t,
                });

                await Driver.update({
                    status: DriverStatus.ON_TRIP,
                }, {
                    where: { id: driverId },
                    transaction: t,
                });
            });

            // Clear the offer from Redis so others stop seeing it
            await redisClient.del(offerKey);

            // Get driver details with user info
            const driverWithUser = await Driver.findByPk(driverId, {
                include: [{ model: User, as: 'user' }],
            });

            // Notify rider that this specific driver accepted
            await notificationService.notifyRideAssigned(
                ride.riderId,
                driverId,
                (driverWithUser as any).user.name,
                10 // Hardcoded estimate or recalculate if needed
            );

            // Notify other drivers that the ride is taken
            // We re-run matching to find who likely received the request
            // In a production system, we might store the list of notified drivers in Redis to be precise
            setImmediate(async () => {
                try {
                    const matchingService = require('../services/matching.service').default;
                    const matchedDrivers = await matchingService.findDrivers({
                        pickupLat: ride.pickupLat,
                        pickupLng: ride.pickupLng,
                        tier: ride.tier,
                    });

                    const otherDrivers = matchedDrivers.filter((d: any) => d.driverId !== driverId);
                    const otherDriverIds = otherDrivers.map((d: any) => d.driverId);

                    const dbDrivers = await Driver.findAll({
                        where: { id: { [require('sequelize').Op.in]: otherDriverIds } },
                        include: [{ model: User, as: 'user' }],
                    });

                    const notifyPromises = dbDrivers.map((d: any) =>
                        notificationService.notifyRideTaken(d.user.id, rideId)
                    );

                    await Promise.all(notifyPromises);
                } catch (e) {
                    console.error('Failed to broadcast RIDE_TAKEN:', e);
                }
            });

            res.json({
                success: true,
                message: 'Ride accepted successfully',
                data: {
                    rideId: ride.id,
                    pickupAddress: ride.pickupAddress,
                    destinationAddress: ride.destinationAddress,
                    estimatedFare: ride.estimatedFare,
                },
            });

        } catch (error: any) {
            if (error.message === 'RIDE_TAKEN') {
                return res.status(409).json({ error: 'Another driver accepted this ride just now.' });
            }
            throw error;
        }

    } catch (error) {
        console.error('Accept ride error:', error);
        res.status(500).json({ error: 'Failed to accept ride' });
    }
};

export const updateStatus = async (req: Request, res: Response) => {
    try {
        const { id: driverId } = req.params;
        const { status } = req.body;

        // Verify driver belongs to user
        const driver = await Driver.findByPk(driverId);

        if (!driver) {
            return res.status(404).json({ error: 'Driver not found' });
        }

        if (driver.userId !== req.user!.userId) {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        // Update status
        await Driver.update({
            status: status as DriverStatus,
        }, {
            where: { id: driverId },
        });

        // If going offline, remove from Redis geospatial index
        if (status === 'OFFLINE') {
            await redisClient.zRem(REDIS_DRIVERS_KEY, driverId);
        }

        // If coming ONLINE, sync pending ride requests
        if (status === 'AVAILABLE') {
            // Fire and forget - don't block the response
            setImmediate(async () => {
                try {
                    // 1. Get driver's current location from Redis
                    const locationData = await redisClient.get(`driver:${driverId}:location`);
                    if (!locationData) return;

                    const activeDriver = await Driver.findByPk(driverId);
                    if (!activeDriver) return;

                    const { latitude: lat1, longitude: lng1 } = JSON.parse(locationData);

                    // 2. Scan for all active ride offers
                    const keys = [];
                    for await (const key of redisClient.scanIterator({
                        MATCH: 'ride:*:offer',
                        COUNT: 100
                    })) {
                        keys.push(key);
                    }

                    if (keys.length === 0) return;

                    // 3. Get all offer details
                    const offers = await redisClient.mGet(keys);

                    // 4. Check matching and notify
                    for (const offerStr of offers) {
                        if (!offerStr) continue;
                        const offer = JSON.parse(offerStr);

                        // Check vehicle tier
                        if (offer.tier !== activeDriver.vehicleTier) continue;

                        // Check distance (Haversine)
                        const dist = haversineDistance(lat1, lng1, offer.pickupLat, offer.pickupLng);

                        // If within 10km (matching radius), notify
                        if (dist <= 10) {
                            await notificationService.notifyDriverRideRequest(
                                driverId,
                                offer.rideId,
                                offer.pickupAddress
                            );
                        }
                    }
                } catch (e) {
                    console.error('Failed to sync pending rides:', e);
                }
            });
        }

        res.json({
            success: true,
            message: 'Status updated',
            data: { status },
        });
    } catch (error) {
        console.error('Update status error:', error);
        res.status(500).json({ error: 'Failed to update status' });
    }
};

export const rejectRide = async (req: Request, res: Response) => {
    try {
        const { id: driverId } = req.params;
        const { rideId } = req.body;

        // Verify driver belongs to user
        const driver = await Driver.findByPk(driverId);

        if (!driver) {
            return res.status(404).json({ error: 'Driver not found' });
        }

        if (driver.userId !== req.user!.userId) {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        // Check if this driver has a pending offer
        const offerKey = `ride:${rideId}:offer`;
        const offerData = await redisClient.get(offerKey);

        if (!offerData) {
            return res.status(410).json({ error: 'Ride offer expired or not found' });
        }

        const offer = JSON.parse(offerData);
        if (offer.driverId !== driverId) {
            return res.status(403).json({ error: 'Ride not offered to you' });
        }

        // Clear the offer
        await redisClient.del(offerKey);

        // TODO: Find next available driver (future enhancement)
        // For now, ride will timeout after 30s and rider can try again

        res.json({
            success: true,
            message: 'Ride rejected',
        });
    } catch (error) {
        console.error('Reject ride error:', error);
        res.status(500).json({ error: 'Failed to reject ride' });
    }
};

export const getDriver = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const driver = await Driver.findByPk(id, {
            include: [{
                model: User,
                as: 'user',
                attributes: ['id', 'name', 'phone', 'email'],
            }],
        });

        if (!driver) {
            return res.status(404).json({ error: 'Driver not found' });
        }

        res.json({
            success: true,
            data: driver,
        });
    } catch (error) {
        console.error('Get driver error:', error);
        res.status(500).json({ error: 'Failed to fetch driver' });
    }
};

const haversineDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const toRad = (x: number) => (x * Math.PI) / 180;
    const R = 6371; // Earth radius in km

    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);

    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};
