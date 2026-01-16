import { Request, Response, NextFunction } from 'express';
import redisClient from '../config/redis';

const IDEMPOTENCY_TTL = 86400; // 24 hours

export const idempotencyMiddleware = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const idempotencyKey = req.headers['idempotency-key'] as string;

    if (!idempotencyKey) {
        return next();
    }

    try {
        const cacheKey = `idempotency:${idempotencyKey}`;
        const cached = await redisClient.get(cacheKey);

        if (cached) {
            const response = JSON.parse(cached);
            return res.status(response.status).json(response.data);
        }

        // Store original send function
        const originalSend = res.send.bind(res);

        // Override send to cache response
        res.send = function (body: any): Response {
            if (res.statusCode >= 200 && res.statusCode < 300) {
                const responseData = {
                    status: res.statusCode,
                    data: typeof body === 'string' ? JSON.parse(body) : body,
                };

                redisClient.setEx(
                    cacheKey,
                    IDEMPOTENCY_TTL,
                    JSON.stringify(responseData)
                ).catch(err => console.error('Idempotency cache error:', err));
            }

            return originalSend(body);
        };

        next();
    } catch (error) {
        console.error('Idempotency middleware error:', error);
        next();
    }
};
