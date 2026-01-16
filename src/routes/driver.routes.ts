import { Router } from 'express';
import { updateLocation, acceptRide, rejectRide, updateStatus, getDriver, getActiveDriverRide } from '../controllers/driver.controller';
import { authMiddleware, requireRole } from '../middleware/auth.middleware';
import { validate } from '../middleware/validation.middleware';
import { locationLimiter } from '../middleware/ratelimit.middleware';
import { updateDriverLocationSchema, acceptRideSchema } from '../validators/schemas';

const router = Router();

// All routes require authentication
router.use(authMiddleware);
router.use(requireRole('DRIVER'));

// Get active ride for driver
router.get(
    '/active',
    getActiveDriverRide
);

// Update driver location
router.post(
    '/:id/location',
    locationLimiter,
    validate(updateDriverLocationSchema),
    updateLocation
);

// Accept ride
router.post(
    '/:id/accept',
    validate(acceptRideSchema),
    acceptRide
);

// Reject ride
router.post(
    '/:id/reject',
    validate(acceptRideSchema), // Same schema as accept
    rejectRide
);

// Update driver status
router.patch(
    '/:id/status',
    updateStatus
);

// Get driver details
router.get(
    '/:id',
    getDriver
);

export default router;
