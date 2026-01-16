import { Op } from 'sequelize';
import redisClient from '../config/redis';
import { Ride, Driver } from '../models';
import { VehicleTier, RideStatus, DriverStatus } from '../models';

const SURGE_CACHE_TTL = 60; // 1 minute

/**
 * Get surge multiplier for a location and vehicle tier
 */
const getSurgeMultiplier = async (
    lat: number,
    lng: number,
    tier: VehicleTier
): Promise<number> => {
    const cacheKey = `surge:${lat.toFixed(2)}:${lng.toFixed(2)}:${tier}`;

    try {
        // Check cache
        const cached = await redisClient.get(cacheKey);
        if (cached) {
            return parseFloat(cached);
        }

        // Define region (approx 5km x 5km)
        const latDelta = 0.05;
        const lngDelta = 0.05;

        // Count active rides in region
        const activeRides = await Ride.count({
            where: {
                tier,
                status: {
                    [Op.in]: [RideStatus.PENDING, RideStatus.ASSIGNED, RideStatus.IN_PROGRESS],
                },
                pickupLat: {
                    [Op.between]: [lat - latDelta, lat + latDelta],
                },
                pickupLng: {
                    [Op.between]: [lng - lngDelta, lng + lngDelta],
                },
            },
        });

        // Count available drivers in region
        const availableDrivers = await Driver.count({
            where: {
                vehicleTier: tier,
                status: DriverStatus.AVAILABLE,
                currentLocationLat: {
                    [Op.between]: [lat - latDelta, lat + latDelta],
                },
                currentLocationLng: {
                    [Op.between]: [lng - lngDelta, lng + lngDelta],
                },
            },
        });

        // Calculate multiplier
        const multiplier = calculateMultiplier(activeRides, availableDrivers);

        // Cache result
        await redisClient.setEx(cacheKey, SURGE_CACHE_TTL, multiplier.toString());

        // Store in database for analytics (optional)
        // await SurgePricing.create({ ... });

        return multiplier;
    } catch (error) {
        console.error('Get surge multiplier error:', error);
        return 1.0; // Default to no surge on error
    }
};

/**
 * Calculate surge multiplier based on demand/supply ratio
 */
const calculateMultiplier = (demand: number, supply: number): number => {
    if (supply === 0) return 3.0; // Max surge

    const ratio = demand / supply;

    if (ratio > 2.0) return 3.0;
    if (ratio > 1.5) return 2.5;
    if (ratio > 1.0) return 2.0;
    if (ratio > 0.7) return 1.5;
    if (ratio > 0.5) return 1.2;

    return 1.0; // No surge
};

export default {
    getSurgeMultiplier,
};
