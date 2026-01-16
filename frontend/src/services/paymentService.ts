import api from './api';

export const paymentService = {
    /**
     * Create a new payment for a completed ride
     */
    createPayment: async (rideId: string, paymentMethod: string) => {
        const response = await api.post('/payments', {
            rideId,
            paymentMethod,
        }, {
            headers: {
                'Idempotency-Key': `payment-${rideId}-${Date.now()}`,
            },
        });
        return response.data;
    },

    /**
     * Get payment details
     */
    getPayment: async (paymentId: string) => {
        const response = await api.get(`/payments/${paymentId}`);
        return response.data;
    },

    /**
     * Retry a failed payment
     */
    retryPayment: async (paymentId: string) => {
        const response = await api.post(`/payments/${paymentId}/retry`);
        return response.data;
    },
};

export default paymentService;
