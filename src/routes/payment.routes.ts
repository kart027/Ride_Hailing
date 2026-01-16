import { Router } from 'express';
import { createPayment, getPayment, retryPayment } from '../controllers/payment.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { validate } from '../middleware/validation.middleware';
import { idempotencyMiddleware } from '../middleware/idempotency.middleware';
import { createPaymentSchema } from '../validators/schemas';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

// Create payment
router.post(
    '/',
    validate(createPaymentSchema),
    idempotencyMiddleware,
    createPayment
);

// Get payment status
router.get(
    '/:id',
    getPayment
);

// Retry failed payment
router.post(
    '/:id/retry',
    retryPayment
);

export default router;
