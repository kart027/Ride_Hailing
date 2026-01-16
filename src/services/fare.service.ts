import { VehicleTier } from '../models';

interface FareBreakdown {
    baseFare: number;
    distanceFare: number;
    timeFare: number;
    surgeFare: number;
    totalFare: number;
}

const TIER_RATES = {
    ECONOMY: { base: 50, perKm: 12, perMin: 2 },
    PREMIUM: { base: 100, perKm: 18, perMin: 3 },
    LUXURY: { base: 200, perKm: 25, perMin: 5 },
};

/**
 * Calculate fare breakdown for a completed trip
 */
export const calculateFare = (
    tier: VehicleTier,
    distanceKm: number,
    durationMinutes: number,
    surgeMultiplier: number
): FareBreakdown => {
    const rate = TIER_RATES[tier];

    const baseFare = rate.base;
    const distanceFare = distanceKm * rate.perKm;
    const timeFare = durationMinutes * rate.perMin;

    const subtotal = baseFare + distanceFare + timeFare;
    const surgeFare = subtotal * (surgeMultiplier - 1);
    const totalFare = subtotal + surgeFare;

    return {
        baseFare: round(baseFare),
        distanceFare: round(distanceFare),
        timeFare: round(timeFare),
        surgeFare: round(surgeFare),
        totalFare: round(totalFare),
    };
};

/**
 * Estimate fare before trip starts
 */
export const estimateFare = (
    tier: VehicleTier,
    estimatedDistanceKm: number,
    estimatedDurationMinutes: number,
    surgeMultiplier: number
): number => {
    const fareBreakdown = calculateFare(
        tier,
        estimatedDistanceKm,
        estimatedDurationMinutes,
        surgeMultiplier
    );

    return fareBreakdown.totalFare;
};

/**
 * Round to 2 decimal places
 */
const round = (value: number): number => {
    return Math.round(value * 100) / 100;
};

export default {
    calculateFare,
    estimateFare,
};
