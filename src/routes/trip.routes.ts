import { Router } from 'express';
import { startTrip, endTrip, getTrip } from '../controllers/trip.controller';
import { authMiddleware, requireRole } from '../middleware/auth.middleware';
import { validate } from '../middleware/validation.middleware';
import { endTripSchema } from '../validators/schemas';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

// Start trip (drivers only)
router.post(
    '/start',
    requireRole('DRIVER'),
    startTrip
);

// End trip (drivers only)
router.post(
    '/:id/end',
    requireRole('DRIVER'),
    validate(endTripSchema),
    endTrip
);

// Get trip details
router.get(
    '/:id',
    getTrip
);

export default router;
