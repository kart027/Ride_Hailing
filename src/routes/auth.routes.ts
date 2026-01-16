import { Router } from 'express';
import { register, registerDriver, login, getMe } from '../controllers/auth.controller';
import { validate } from '../middleware/validation.middleware';
import { authMiddleware } from '../middleware/auth.middleware';
import { loginSchema, registerSchema, registerDriverSchema } from '../validators/schemas';

const router = Router();

// Public routes
router.post('/register', validate(registerSchema), register);
router.post('/register-driver', validate(registerDriverSchema), registerDriver);
router.post('/login', validate(loginSchema), login);

// Protected routes
router.get('/me', authMiddleware, getMe);

export default router;
