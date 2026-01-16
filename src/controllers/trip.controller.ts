import { Request, Response } from 'express';
import sequelize from '../config/database';
import redisClient from '../config/redis';
import { Trip, Ride, Driver, User } from '../models';
import { RideStatus, DriverStatus } from '../models';
import fareService from '../services/fare.service';
import notificationService from '../services/notification.service';
import { getDistance } from 'geolib';

// Optional New Relic
let newrelic: any = null;
try { newrelic = require('newrelic'); } catch (e) { }

export const startTrip = async (req: Request, res: Response) => {
    try {
        const { rideId } = req.body;
        const userId = req.user!.userId;

        // Verify ride exists and belongs to driver
        const ride = await Ride.findByPk(rideId, {
            include: [{ model: Driver, as: 'driver' }],
        });

        if (!ride) {
            return res.status(404).json({ error: 'Ride not found' });
        }

        const driver = (ride as any).driver;
        if (driver?.userId !== userId) {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        if (ride.status !== RideStatus.ASSIGNED) {
            return res.status(400).json({ error: 'Ride must be in ASSIGNED status to start' });
        }

        // Create trip and update ride status
        const trip = await sequelize.transaction(async (t) => {
            const newTrip = await Trip.create({
                rideId,
                driverId: ride.driverId!,
                startedAt: new Date(),
            }, { transaction: t });

            await Ride.update({
                status: RideStatus.IN_PROGRESS,
            }, {
                where: { id: rideId },
                transaction: t,
            });

            return newTrip;
        });

        // Invalidate ride cache
        await redisClient.del(`ride:${rideId}`);

        // Notify rider
        await notificationService.notifyTripStarted(ride.riderId, trip.id);

        res.json({
            success: true,
            data: { tripId: trip.id },
        });
    } catch (error) {
        console.error('Start trip error:', error);
        res.status(500).json({ error: 'Failed to start trip' });
    }
};

export const endTrip = async (req: Request, res: Response) => {
    const startTime = Date.now();

    try {
        const { id: tripId } = req.params;
        const { endLat, endLng } = req.body;
        const userId = req.user!.userId;

        // Fetch trip with ride details
        const trip = await Trip.findByPk(tripId, {
            include: [
                {
                    model: Ride,
                    as: 'ride',
                },
                {
                    model: Driver,
                    as: 'driver',
                },
            ],
        });

        if (!trip) {
            return res.status(404).json({ error: 'Trip not found' });
        }

        const driver = (trip as any).driver;
        if (driver.userId !== userId) {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        if (trip.endedAt) {
            return res.status(400).json({ error: 'Trip already ended' });
        }

        const endedAt = new Date();
        const durationMinutes = Math.ceil(
            (endedAt.getTime() - trip.startedAt.getTime()) / (1000 * 60)
        );

        const ride = (trip as any).ride;

        // Calculate actual distance
        const distanceMeters = getDistance(
            { latitude: ride.pickupLat, longitude: ride.pickupLng },
            { latitude: endLat, longitude: endLng }
        );
        const distanceKm = distanceMeters / 1000;

        // Calculate fare
        const fareBreakdown = fareService.calculateFare(
            ride.tier,
            distanceKm,
            durationMinutes,
            ride.surgeMultiplier
        );

        // Update trip and ride
        await sequelize.transaction(async (t) => {
            await Trip.update({
                endedAt,
                distanceKm,
                durationMinutes,
                baseFare: fareBreakdown.baseFare,
                distanceFare: fareBreakdown.distanceFare,
                timeFare: fareBreakdown.timeFare,
                surgeFare: fareBreakdown.surgeFare,
                totalFare: fareBreakdown.totalFare,
            }, {
                where: { id: tripId },
                transaction: t,
            });

            await Ride.update({
                status: RideStatus.COMPLETED,
            }, {
                where: { id: trip.rideId },
                transaction: t,
            });

            // Update driver stats
            await Driver.update({
                status: DriverStatus.AVAILABLE,
                totalTrips: sequelize.literal('total_trips + 1'),
            }, {
                where: { id: trip.driverId },
                transaction: t,
            });
        });

        // Invalidate caches
        await redisClient.del(`ride:${trip.rideId}`);
        await redisClient.del(`trip:${tripId}`);

        // Notify rider
        await notificationService.notifyTripCompleted(
            ride.riderId,
            trip.id,
            fareBreakdown.totalFare
        );

        const duration = Date.now() - startTime;
        newrelic.recordMetric('Custom/API/EndTrip/LatencyMs', duration);

        res.json({
            success: true,
            data: {
                tripId: trip.id,
                rideId: trip.rideId,
                fareBreakdown,
                distanceKm,
                durationMinutes,
            },
        });
    } catch (error) {
        console.error('End trip error:', error);
        res.status(500).json({ error: 'Failed to end trip' });
    }
};

export const getTrip = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const trip = await Trip.findByPk(id, {
            include: [
                {
                    model: Ride,
                    as: 'ride',
                    include: [{
                        model: User,
                        as: 'rider',
                        attributes: ['id', 'name', 'phone'],
                    }],
                },
                {
                    model: Driver,
                    as: 'driver',
                    include: [{
                        model: User,
                        as: 'user',
                        attributes: ['id', 'name', 'phone'],
                    }],
                },
            ],
        });

        if (!trip) {
            return res.status(404).json({ error: 'Trip not found' });
        }

        res.json({
            success: true,
            data: trip,
        });
    } catch (error) {
        console.error('Get trip error:', error);
        res.status(500).json({ error: 'Failed to fetch trip' });
    }
};
