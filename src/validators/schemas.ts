import { z } from 'zod';

export const createRideSchema = z.object({
    body: z.object({
        pickupLat: z.number().min(-90).max(90),
        pickupLng: z.number().min(-180).max(180),
        pickupAddress: z.string().min(1),
        destinationLat: z.number().min(-90).max(90),
        destinationLng: z.number().min(-180).max(180),
        destinationAddress: z.string().min(1),
        tier: z.enum(['ECONOMY', 'PREMIUM', 'LUXURY']),
    }),
});

export const getRideSchema = z.object({
    params: z.object({
        id: z.string().uuid(),
    }),
});

export const updateDriverLocationSchema = z.object({
    params: z.object({
        id: z.string().uuid(),
    }),
    body: z.object({
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
    }),
});

export const acceptRideSchema = z.object({
    params: z.object({
        id: z.string().uuid(),
    }),
    body: z.object({
        rideId: z.string().uuid(),
    }),
});

export const endTripSchema = z.object({
    params: z.object({
        id: z.string().uuid(),
    }),
    body: z.object({
        endLat: z.number().min(-90).max(90),
        endLng: z.number().min(-180).max(180),
    }),
});

export const createPaymentSchema = z.object({
    body: z.object({
        rideId: z.string().uuid(),
        paymentMethod: z.string().min(1),
    }),
});

export const loginSchema = z.object({
    body: z.object({
        email: z.string().email(),
        password: z.string().min(6),
    }),
});

export const registerSchema = z.object({
    body: z.object({
        email: z.string().email(),
        phone: z.string().min(10),
        name: z.string().min(1),
        password: z.string().min(6),
        role: z.enum(['RIDER', 'DRIVER']),
    }),
});

export const registerDriverSchema = z.object({
    body: z.object({
        email: z.string().email(),
        phone: z.string().min(10),
        name: z.string().min(1),
        password: z.string().min(6),
        vehicleTier: z.enum(['ECONOMY', 'PREMIUM', 'LUXURY']),
        vehicleNumber: z.string().min(1),
        vehicleModel: z.string().min(1),
        licenseNumber: z.string().min(1),
    }),
});
