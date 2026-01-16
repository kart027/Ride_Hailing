import WS from 'ws';
import redisClient from '../config/redis';
import sequelize from '../config/database';

interface NotificationData {
    userId: string;
    type: string;
    title: string;
    message: string;
    data?: any;
}

// Store WebSocket connections
const connections = new Map<string, WS>();

/**
 * Initialize WebSocket server
 */
export const initializeWebSocketServer = (wss: WS.Server): void => {
    wss.on('connection', (ws: WS, req: any) => {
        const userId = req.userId;

        if (userId) {
            connections.set(userId, ws);
            console.log(`WebSocket connected: ${userId}`);

            ws.on('close', () => {
                connections.delete(userId);
                console.log(`WebSocket disconnected: ${userId}`);
            });
        }
    });

    // Subscribe to Redis pub/sub for multi-server support
    subscribeToNotifications();
};

/**
 * Send notification to a user
 */
export const sendNotification = async (notification: NotificationData): Promise<void> => {
    const { userId, type, title, message, data } = notification;

    try {
        // Save to database
        const Notification = (await import('../models')).default;
        await sequelize.models.Notification?.create({
            userId,
            type,
            title,
            message,
            data: JSON.stringify(data),
            read: false,
        });

        // Publish to Redis (for multi-server)
        await redisClient.publish('notifications', JSON.stringify(notification));

        // Send via WebSocket (current server)
        const ws = connections.get(userId);
        if (ws && ws.readyState === WS.OPEN) {
            ws.send(JSON.stringify({ type, title, message, data }));
        }
    } catch (error) {
        console.error('Send notification error:', error);
    }
};

/**
 * Subscribe to Redis notifications
 */
const subscribeToNotifications = async (): Promise<void> => {
    try {
        const subscriber = redisClient.duplicate();
        await subscriber.connect();

        await subscriber.subscribe('notifications', (message) => {
            const notification = JSON.parse(message);
            const ws = connections.get(notification.userId);

            if (ws && ws.readyState === WS.OPEN) {
                ws.send(JSON.stringify({
                    type: notification.type,
                    title: notification.title,
                    message: notification.message,
                    data: notification.data,
                }));
            }
        });
    } catch (error) {
        console.error('Redis subscribe error:', error);
    }
};

/**
 * Notify rider that a driver has been assigned
 */
export const notifyRideAssigned = async (
    riderId: string,
    driverId: string,
    driverName: string,
    estimatedTimeMinutes: number
): Promise<void> => {
    await sendNotification({
        userId: riderId,
        type: 'RIDE_ASSIGNED',
        title: 'Driver Assigned',
        message: `${driverName} will arrive in ~${estimatedTimeMinutes} minutes`,
        data: { driverId, estimatedTimeMinutes },
    });
};

/**
 * Notify driver of a new ride request
 */
export const notifyDriverRideRequest = async (
    driverId: string,
    rideId: string,
    pickupAddress: string
): Promise<void> => {
    console.log(`🔔 Sending RIDE_REQUEST notification to driver userId: ${driverId}, rideId: ${rideId}`);

    await sendNotification({
        userId: driverId,
        type: 'RIDE_REQUEST',
        title: 'New Ride Request',
        message: `Pickup: ${pickupAddress}`,
        data: { rideId, pickupAddress },
    });

    console.log(`✅ RIDE_REQUEST notification sent successfully`);
};

/**
 * Notify rider that trip has started
 */
export const notifyTripStarted = async (
    riderId: string,
    tripId: string
): Promise<void> => {
    await sendNotification({
        userId: riderId,
        type: 'TRIP_STARTED',
        title: 'Trip Started',
        message: 'Your trip has begun',
        data: { tripId },
    });
};

/**
 * Notify rider that trip is complete
 */
export const notifyTripCompleted = async (
    riderId: string,
    tripId: string,
    totalFare: number
): Promise<void> => {
    await sendNotification({
        userId: riderId,
        type: 'TRIP_COMPLETED',
        title: 'Trip Completed',
        message: `Total fare: ₹${totalFare.toFixed(2)}`,
        data: { tripId, totalFare },
    });
};

/**
 * Notify rider that ride was cancelled
 */
export const notifyRiderRideCancelled = async (
    riderId: string,
    reason: string
): Promise<void> => {
    await sendNotification({
        userId: riderId,
        type: 'RIDE_CANCELLED',
        title: 'Ride Cancelled',
        message: reason,
        data: { reason },
    });
};

/**
 * Notify driver that a ride has been taken by someone else
 */
export const notifyRideTaken = async (
    driverId: string,
    rideId: string
): Promise<void> => {
    // We send this silently (or with a toast) to update the UI list
    await sendNotification({
        userId: driverId,
        type: 'RIDE_TAKEN',
        title: 'Ride Taken',
        message: 'This ride is no longer available',
        data: { rideId },
    });
};

export default {
    initializeWebSocketServer,
    sendNotification,
    notifyRideAssigned,
    notifyDriverRideRequest,
    notifyTripStarted,
    notifyTripCompleted,
    notifyRiderRideCancelled,
    notifyRideTaken,
};
