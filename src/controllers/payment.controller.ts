import { Request, Response } from 'express';
import { Payment, Ride } from '../models';
import { PaymentStatus } from '../models';

// Optional New Relic
let newrelic: any = null;
try { newrelic = require('newrelic'); } catch (e) { }

// Mock PSP integration

export const createPayment = async (req: Request, res: Response) => {
    const startTime = Date.now();

    try {
        const { rideId, paymentMethod } = req.body;
        const userId = req.user!.userId;

        // Verify ride exists and belongs to user
        const ride = await Ride.findByPk(rideId, {
            include: [{ association: 'trip' }],
        });

        if (!ride) {
            return res.status(404).json({ error: 'Ride not found' });
        }

        if (ride.riderId !== userId) {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        if (ride.status !== 'COMPLETED') {
            return res.status(400).json({ error: 'Ride must be completed before payment' });
        }

        const trip = (ride as any).trip;
        if (!trip || !trip.totalFare) {
            return res.status(400).json({ error: 'Fare not calculated' });
        }

        // Check for existing payment
        const existingPayment = await Payment.findOne({
            where: { rideId },
        });

        if (existingPayment) {
            return res.status(400).json({ error: 'Payment already exists for this ride' });
        }

        // Create payment record
        const payment = await Payment.create({
            rideId,
            amount: trip.totalFare,
            status: PaymentStatus.PROCESSING,
            paymentMethod,
            idempotencyKey: req.headers['idempotency-key'] as string,
        });

        // Simulate PSP call (in production, call actual PSP API)
        setImmediate(async () => {
            try {
                const pspResponse = await simulatePSPPayment(payment.id, payment.amount);

                // Update payment status
                await Payment.update({
                    status: pspResponse.success ? PaymentStatus.COMPLETED : PaymentStatus.FAILED,
                    pspReference: pspResponse.reference,
                    pspResponse: JSON.stringify(pspResponse),
                }, {
                    where: { id: payment.id },
                });
            } catch (error) {
                console.error('PSP payment error:', error);
                await Payment.update({
                    status: PaymentStatus.FAILED,
                }, {
                    where: { id: payment.id },
                });
            }
        });

        const duration = Date.now() - startTime;
        newrelic.recordMetric('Custom/API/CreatePayment/LatencyMs', duration);

        res.json({
            success: true,
            data: {
                paymentId: payment.id,
                amount: payment.amount,
                status: payment.status,
            },
        });
    } catch (error) {
        console.error('Create payment error:', error);
        res.status(500).json({ error: 'Failed to create payment' });
    }
};

export const getPayment = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const payment = await Payment.findByPk(id, {
            include: [{
                model: Ride,
                as: 'ride',
                attributes: ['id', 'riderId', 'pickupAddress', 'destinationAddress'],
            }],
        });

        if (!payment) {
            return res.status(404).json({ error: 'Payment not found' });
        }

        res.json({
            success: true,
            data: payment,
        });
    } catch (error) {
        console.error('Get payment error:', error);
        res.status(500).json({ error: 'Failed to fetch payment' });
    }
};

export const retryPayment = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const userId = req.user!.userId;

        const payment = await Payment.findByPk(id, {
            include: [{ model: Ride, as: 'ride' }],
        });

        if (!payment) {
            return res.status(404).json({ error: 'Payment not found' });
        }

        const ride = (payment as any).ride;
        if (ride.riderId !== userId) {
            return res.status(403).json({ error: 'Unauthorized' });
        }

        if (payment.status !== PaymentStatus.FAILED) {
            return res.status(400).json({ error: 'Can only retry failed payments' });
        }

        // Update to processing
        await Payment.update({
            status: PaymentStatus.PROCESSING,
        }, {
            where: { id },
        });

        // Retry PSP call
        const pspResponse = await simulatePSPPayment(payment.id, payment.amount);

        // Update payment status
        await Payment.update({
            status: pspResponse.success ? PaymentStatus.COMPLETED : PaymentStatus.FAILED,
            pspReference: pspResponse.reference,
            pspResponse: JSON.stringify(pspResponse),
        }, {
            where: { id },
        });

        const updatedPayment = await Payment.findByPk(id);

        res.json({
            success: true,
            data: {
                paymentId: updatedPayment!.id,
                status: updatedPayment!.status,
            },
        });
    } catch (error) {
        console.error('Retry payment error:', error);
        res.status(500).json({ error: 'Failed to retry payment' });
    }
};

/**
 * Simulate PSP payment (mock)
 * In production, replace with actual PSP API calls
 */
async function simulatePSPPayment(
    paymentId: string,
    amount: number
): Promise<{ success: boolean; reference: string }> {
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 500));

    // 95% success rate
    const success = Math.random() > 0.05;

    return {
        success,
        reference: `PSP_${paymentId}_${Date.now()}`,
    };
}
