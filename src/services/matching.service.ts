import { Op } from 'sequelize';
import redisClient from '../config/redis';
import { Driver } from '../models';
import { VehicleTier, DriverStatus } from '../models';

// Optional New Relic
let newrelic: any = null;
try { newrelic = require('newrelic'); } catch (e) { }

const REDIS_DRIVERS_KEY = 'drivers:locations';
const LOCK_TTL = 30; // 30 seconds

interface MatchingRequest {
    pickupLat: number;
    pickupLng: number;
    tier: VehicleTier;
}

interface MatchedDriver {
    driverId: string;
    distance: number;
    estimatedTimeMinutes: number;
    score: number;
}

/**
 * Find all available drivers for a ride request (Broadcast)
 */
const findDrivers = async (request: MatchingRequest): Promise<MatchedDriver[]> => {
    const startTime = Date.now();

    try {
        // Try with 5km radius first
        let nearbyDrivers = await searchNearbyDrivers(
            request.pickupLat,
            request.pickupLng,
            5
        );

        // If not found, try 10km radius
        if (nearbyDrivers.length === 0) {
            nearbyDrivers = await searchNearbyDrivers(
                request.pickupLat,
                request.pickupLng,
                10
            );
        }

        if (nearbyDrivers.length === 0) {
            return [];
        }

        // Get available drivers from database
        const driverIds = nearbyDrivers.map(d => d.member);
        const availableDrivers = await Driver.findAll({
            where: {
                id: { [Op.in]: driverIds },
                status: DriverStatus.AVAILABLE,
                vehicleTier: request.tier,
            },
            attributes: ['id', 'rating', 'totalTrips'],
        });

        if (availableDrivers.length === 0) {
            return [];
        }

        // Score and rank drivers
        const scoredDrivers = availableDrivers.map(driver => {
            const geoData = nearbyDrivers.find(d => d.member === driver.id)!;
            const distanceKm = geoData.distance;
            const estimatedTimeMinutes = Math.ceil((distanceKm / 30) * 60); // 30km/h avg

            // Scoring: 70% distance, 30% rating
            const distanceScore = Math.max(0, 100 - (distanceKm * 10));
            const ratingScore = (driver.rating / 5) * 100;
            const score = distanceScore * 0.7 + ratingScore * 0.3;

            return {
                driverId: driver.id,
                distance: distanceKm,
                estimatedTimeMinutes,
                score,
            };
        });

        // Sort by score (highest first) - logic preserved just in case we want to prioritize later
        scoredDrivers.sort((a, b) => b.score - a.score);

        const duration = Date.now() - startTime;
        if (newrelic) {
            newrelic.recordMetric('Custom/Matching/LatencyMs', duration);
        }

        return scoredDrivers;
    } catch (error) {
        console.error('Driver matching error:', error);
        return [];
    }
};

/**
 * Search for nearby drivers using Redis geospatial index
 */
const searchNearbyDrivers = async (
    lat: number,
    lng: number,
    radiusKm: number
): Promise<Array<{ member: string; distance: number }>> => {
    try {
        // Use GEORADIUS command
        const results: any = await redisClient.sendCommand([
            'GEORADIUS',
            REDIS_DRIVERS_KEY,
            lng.toString(),
            lat.toString(),
            radiusKm.toString(),
            'km',
            'WITHDIST',
            'ASC',
            'COUNT',
            '50'
        ]);

        if (!results || results.length === 0) {
            return [];
        }

        // Parse results: [[memberId, distance], ...]
        return results.map((r: any[]) => ({
            member: r[0],
            distance: parseFloat(r[1]),
        }));
    } catch (error) {
        console.error('Redis geoRadius error:', error);
        return [];
    }
};

/**
 * Lock a driver to prevent concurrent assignments
 */
const lockDriver = async (driverId: string, rideId: string): Promise<boolean> => {
    try {
        const lockKey = `driver:${driverId}:lock`;
        const result = await redisClient.set(lockKey, rideId, {
            NX: true,
            EX: LOCK_TTL,
        });

        return result === 'OK';
    } catch (error) {
        console.error('Lock driver error:', error);
        return false;
    }
};

/**
 * Unlock a driver (release lock)
 */
const unlockDriver = async (driverId: string): Promise<void> => {
    try {
        const lockKey = `driver:${driverId}:lock`;
        await redisClient.del(lockKey);
    } catch (error) {
        console.error('Unlock driver error:', error);
    }
};

export default {
    findDrivers,
    lockDriver,
    unlockDriver,
};
