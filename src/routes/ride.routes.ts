import { Router } from 'express';
import { createRide, getRide, cancelRide, getActiveRiderRide } from '../controllers/ride.controller';
import { authMiddleware, requireRole } from '../middleware/auth.middleware';
import { validate } from '../middleware/validation.middleware';
import { idempotencyMiddleware } from '../middleware/idempotency.middleware';
import { rideCreationLimiter } from '../middleware/ratelimit.middleware';
import { createRideSchema, getRideSchema } from '../validators/schemas';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

// Get active ride for rider
router.get(
    '/rider/active',
    requireRole('RIDER'),
    getActiveRiderRide
);

// Create ride (riders only)
router.post(
    '/',
    requireRole('RIDER'),
    rideCreationLimiter,
    validate(createRideSchema),
    idempotencyMiddleware,
    createRide
);

// Get ride details
router.get(
    '/:id',
    validate(getRideSchema),
    getRide
);

// Cancel ride
router.patch(
    '/:id/cancel',
    cancelRide
);

export default router;
