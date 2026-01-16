import rateLimit from 'express-rate-limit';
import redisClient from '../config/redis';

// Rate limiter for general API endpoints
export const apiLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 100, // 100 requests per minute
    message: 'Too many requests from this IP, please try again later',
    standardHeaders: true,
    legacyHeaders: false,
});

// Stricter rate limiter for location updates (high frequency)
export const locationLimiter = rateLimit({
    windowMs: 1000, // 1 second
    max: 10, // 10 updates per second per driver
    message: 'Location update rate exceeded',
    standardHeaders: true,
    legacyHeaders: false,
});

// Rate limiter for ride creation
export const rideCreationLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 5, // 5 ride requests per minute
    message: 'Too many ride requests, please wait before creating another',
    standardHeaders: true,
    legacyHeaders: false,
});
