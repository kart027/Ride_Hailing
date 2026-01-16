// Import New Relic first (optional - if configured)
try {
    require('newrelic');
} catch (error) {
    console.log('⚠️  New Relic not configured - monitoring disabled');
}

import express, { Application } from 'express';
import cors from 'cors';
import http from 'http';
import { WebSocketServer } from 'ws';
import jwt from 'jsonwebtoken';
import { config } from './config/config';
import redisClient from './config/redis';
import sequelize, { testConnection } from './config/database';
import notificationService from './services/notification.service';
import { locationWorker } from './workers/location.worker';

// Middleware
import { errorHandler } from './middleware/error.middleware';
import { apiLimiter } from './middleware/ratelimit.middleware';

// Routes
import authRoutes from './routes/auth.routes';
import rideRoutes from './routes/ride.routes';
import driverRoutes from './routes/driver.routes';
import tripRoutes from './routes/trip.routes';
import paymentRoutes from './routes/payment.routes';

// Create Express app
const app: Application = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

/**
 * Initialize middlewares
 */
const initializeMiddlewares = (): void => {
    app.use(cors());
    app.use(express.json());
    app.use(express.urlencoded({ extended: true }));

    // Global rate limiter
    app.use('/v1', apiLimiter);

    // Health check endpoint
    app.get('/health', (req, res) => {
        res.json({
            status: 'ok',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
        });
    });
};

/**
 * Initialize routes
 */
const initializeRoutes = (): void => {
    app.use('/v1/auth', authRoutes);
    app.use('/v1/rides', rideRoutes);
    app.use('/v1/drivers', driverRoutes);
    app.use('/v1/trips', tripRoutes);
    app.use('/v1/payments', paymentRoutes);
};

/**
 * Initialize WebSocket server
 */
const initializeWebSocket = (): void => {
    // Authenticate WebSocket connections
    wss.on('connection', (ws, req) => {
        // Extract token from query string
        const url = new URL(req.url!, `http://${req.headers.host}`);
        const token = url.searchParams.get('token');

        if (!token) {
            ws.close(1008, 'Authentication required');
            return;
        }

        try {
            const decoded = jwt.verify(token, config.jwt.secret) as any;
            (req as any).userId = decoded.userId;

            console.log(`WebSocket connected: ${decoded.userId}`);
        } catch (error) {
            ws.close(1008, 'Invalid token');
            return;
        }
    });

    // Initialize notification service with WebSocket
    notificationService.initializeWebSocketServer(wss);
};

/**
 * Initialize error handling
 */
const initializeErrorHandling = (): void => {
    app.use(errorHandler);
};

/**
 * Start the server
 */
export const startServer = async (): Promise<void> => {
    try {
        // Connect to Redis
        await redisClient.connect();
        console.log('✅ Redis connected');

        // Test database connection
        await testConnection();

        // Start background workers
        console.log('🔄 Starting background workers...');
        locationWorker.start();

        // Start server
        server.listen(config.port, () => {
            console.log(`🚀 Server running on port ${config.port}`);
            console.log(`📊 Environment: ${config.env}`);
            console.log(`🔍 New Relic: ${config.newRelic.licenseKey ? 'Enabled' : 'Disabled'}`);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};

/**
 * Stop the server gracefully
 */
export const stopServer = async (): Promise<void> => {
    try {
        await sequelize.close();
        await redisClient.quit();
        server.close();
        console.log('Server stopped');
    } catch (error) {
        console.error('Error stopping server:', error);
    }
};

// Initialize application
initializeMiddlewares();
initializeRoutes();
initializeWebSocket();
initializeErrorHandling();

// Start background workers
// Start server
startServer();

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('SIGTERM received, shutting down gracefully');
    await locationWorker.stop();
    await stopServer();
    process.exit(0);
});

process.on('SIGINT', async () => {
    console.log('SIGINT received, shutting down gracefully');
    await locationWorker.stop();
    await stopServer();
    process.exit(0);
});

export default app;
