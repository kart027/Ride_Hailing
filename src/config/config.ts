import dotenv from 'dotenv';

dotenv.config();

export const config = {
    env: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT || '3000', 10),

    database: {
        url: process.env.DATABASE_URL!,
    },

    redis: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
        password: process.env.REDIS_PASSWORD || undefined,
    },

    jwt: {
        secret: process.env.JWT_SECRET!,
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    },

    newRelic: {
        licenseKey: process.env.NEW_RELIC_LICENSE_KEY,
        appName: process.env.NEW_RELIC_APP_NAME || 'ride-hailing-system',
    },

    business: {
        surge: {
            maxMultiplier: parseFloat(process.env.SURGE_MULTIPLIER_MAX || '3.0'),
            minMultiplier: parseFloat(process.env.SURGE_MULTIPLIER_MIN || '1.0'),
        },
        matching: {
            searchRadiusKm: parseFloat(process.env.DRIVER_SEARCH_RADIUS_KM || '5'),
            searchRadiusExtendedKm: parseFloat(process.env.DRIVER_SEARCH_RADIUS_EXTENDED_KM || '10'),
            timeoutMs: parseInt(process.env.MATCHING_TIMEOUT_MS || '1000', 10),
        },
        pricing: {
            economy: {
                baseFare: 50,
                perKmRate: 12,
                perMinuteRate: 2,
            },
            premium: {
                baseFare: 100,
                perKmRate: 18,
                perMinuteRate: 3,
            },
            luxury: {
                baseFare: 200,
                perKmRate: 25,
                perMinuteRate: 5,
            },
        },
    },

    payment: {
        pspUrl: process.env.PAYMENT_PSP_URL,
        pspApiKey: process.env.PAYMENT_PSP_API_KEY,
    },
};
