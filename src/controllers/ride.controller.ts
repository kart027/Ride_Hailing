import { Request, Response } from 'express';
import { Op } from 'sequelize';
import sequelize from '../config/database';
import redisClient from '../config/redis';
import { config } from '../config/config';
import { Ride, Driver, User } from '../models';
import { RideStatus, VehicleTier, DriverStatus } from '../models';
import matchingService from '../services/matching.service';
import pricingService from '../services/pricing.service';
import fareService from '../services/fare.service';
import notificationService from '../services/notification.service';
import { getDistance } from 'geolib';

/**
 * Get active ride for the logged-in rider
 */
export const getActiveRiderRide = async (req: Request, res: Response) => {
    try {
        const riderId = req.user!.userId;

        const activeRide = await Ride.findOne({
            where: {
                riderId,
                status: [RideStatus.PENDING, RideStatus.ASSIGNED, RideStatus.IN_PROGRESS],
            },
            include: [
                {
                    model: Driver,
                    as: 'driver',
                    include: [{ model: User, as: 'user' }],
                },
            ],
            order: [['createdAt', 'DESC']],
        });

        if (!activeRide) {
            return res.json({ data: null });
        }

        res.json({ data: activeRide });
    } catch (error: any) {
        console.error('Get active rider ride error:', error);
        res.status(500).json({ error: 'Failed to fetch active ride' });
    }
};

// Optional New Relic
let newrelic: any = null;
try { newrelic = require('newrelic'); } catch (e) { }

export const createRide = async (req: Request, res: Response) => {
    const startTime = Date.now();

    try {
        const {
            pickupLat,
            pickupLng,
            pickupAddress,
            destinationLat,
            destinationLng,
            destinationAddress,
            tier,
        } = req.body;

        const riderId = req.user!.userId;

        // Calculate estimated distance
        const distanceMeters = getDistance(
            { latitude: pickupLat, longitude: pickupLng },
            { latitude: destinationLat, longitude: destinationLng }
        );
        const estimatedDistanceKm = distanceMeters / 1000;
        const estimatedDurationMinutes = Math.ceil((estimatedDistanceKm / 30) * 60);

        // Get surge multiplier
        const surgeMultiplier = await pricingService.getSurgeMultiplier(
            pickupLat,
            pickupLng,
            tier as VehicleTier
        );

        // Calculate estimated fare
        const estimatedFare = fareService.estimateFare(
            tier as VehicleTier,
            estimatedDistanceKm,
            estimatedDurationMinutes,
            surgeMultiplier
        );

        // Create ride record
        const ride = await Ride.create({
            riderId,
            pickupLat,
            pickupLng,
            pickupAddress,
            destinationLat,
            destinationLng,
            destinationAddress,
            tier: tier as VehicleTier,
            estimatedFare,
            surgeMultiplier,
            status: RideStatus.PENDING,
        });

        // Start driver matching asynchronously
        setImmediate(async () => {
            const timeoutMs = config.business.matching.timeoutMs;

            try {
                // Find ALL eligible drivers (Broadcast)
                const matchedDrivers = await matchingService.findDrivers({
                    pickupLat,
                    pickupLng,
                    tier: tier as VehicleTier,
                });

                if (matchedDrivers.length > 0) {
                    // Store OPEN ride offer in Redis
                    const offerKey = `ride:${ride.id}:offer`;
                    await redisClient.setEx(
                        offerKey,
                        Math.ceil(timeoutMs / 1000), // Convert to seconds for Redis
                        JSON.stringify({
                            rideId: ride.id,
                            pickupLat,
                            pickupLng,
                            pickupAddress,
                            tier,
                            status: 'OPEN', // Open to anyone notified
                            offeredAt: Date.now(),
                        })
                    );

                    // Get driver details for notifications
                    const driverIds = matchedDrivers.map(d => d.driverId);
                    const drivers = await Driver.findAll({
                        where: { id: { [Op.in]: driverIds } },
                        include: [{ model: User, as: 'user' }],
                    });

                    // Broadcast notification to ALL drivers
                    const notifyPromises = drivers.map(driver => {
                        return notificationService.notifyDriverRideRequest(
                            (driver as any).user.id,
                            ride.id,
                            pickupAddress
                        );
                    });

                    await Promise.all(notifyPromises);
                    console.log(`📢 Broadcasted ride ${ride.id} to ${drivers.length} drivers`);

                    // Ride stays in PENDING status until driver accepts
                    // Schedule timeout check after configured timeout

                    setTimeout(async () => {
                        try {
                            const currentRide = await Ride.findByPk(ride.id);
                            if (currentRide && currentRide.status === RideStatus.PENDING) {
                                // Driver didn't accept in time, mark as timeout
                                await Ride.update({
                                    status: RideStatus.TIMEOUT,
                                }, {
                                    where: { id: ride.id },
                                });

                                // Unlock all drivers
                                await Promise.all(matchedDrivers.map(d => matchingService.unlockDriver(d.driverId)));

                                // Notify rider
                                await notificationService.notifyRiderRideCancelled(riderId, 'Driver did not accept in time');
                            }
                        } catch (error) {
                            console.error('Timeout check error:', error);
                        }
                    }, timeoutMs);
                } else {
                    // No driver found - mark as timeout
                    await Ride.update({
                        status: RideStatus.TIMEOUT,
                    }, {
                        where: { id: ride.id },
                    });
                }
            } catch (error) {
                console.error('Driver matching error:', error);
            }
        });

        const duration = Date.now() - startTime;
        if (newrelic) {
            newrelic.recordMetric('Custom/API/CreateRide/LatencyMs', duration);
        }

        res.status(201).json({
            success: true,
            data: {
                rideId: ride.id,
                estimatedFare,
                surgeMultiplier,
                status: ride.status,
            },
        });
    } catch (error) {
        console.error('Create ride error:', error);
        res.status(500).json({ error: 'Failed to create ride' });
    }
};

export const getRide = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        // Try cache first
        const cacheKey = `ride:${id}`;
        const cached = await redisClient.get(cacheKey);

        if (cached) {
            return res.json({
                success: true,
                data: JSON.parse(cached),
                cached: true,
            });
        }

        // Fetch from database
        const ride = await Ride.findByPk(id, {
            include: [
                {
                    model: User,
                    as: 'rider',
                    attributes: ['id', 'name', 'phone'],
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

        if (!ride) {
            return res.status(404).json({ error: 'Ride not found' });
        }

        // Cache for 10 seconds
        await redisClient.setEx(cacheKey, 10, JSON.stringify(ride));

        res.json({
            success: true,
            data: ride,
        });
    } catch (error) {
        console.error('Get ride error:', error);
        res.status(500).json({ error: 'Failed to fetch ride' });
    }
};

export const cancelRide = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const userId = req.user!.userId;

        const ride = await Ride.findByPk(id);

        if (!ride) {
            return res.status(404).json({ error: 'Ride not found' });
        }

        if (ride.status === RideStatus.COMPLETED || ride.status === RideStatus.CANCELLED) {
            return res.status(400).json({ error: 'Cannot cancel this ride' });
        }

        // Update ride status
        await sequelize.transaction(async (t) => {
            await Ride.update({
                status: RideStatus.CANCELLED,
            }, {
                where: { id },
                transaction: t,
            });

            // Release driver if assigned
            if (ride.driverId) {
                await Driver.update({
                    status: DriverStatus.AVAILABLE,
                }, {
                    where: { id: ride.driverId },
                    transaction: t,
                });

                await matchingService.unlockDriver(ride.driverId);
            }
        });

        // Invalidate cache
        await redisClient.del(`ride:${id}`);

        res.json({
            success: true,
            message: 'Ride cancelled successfully',
        });
    } catch (error) {
        console.error('Cancel ride error:', error);
        res.status(500).json({ error: 'Failed to cancel ride' });
    }
};
