import { create } from 'zustand';
import api from '../services/api';
import wsService from '../services/websocket';

interface Ride {
    id: string;
    status: string;
    pickupAddress: string;
    destinationAddress: string;
    estimatedFare: number;
    surgeMultiplier: number;
    driver?: any;
}

interface RideStore {
    currentRide: Ride | null;
    rides: Ride[];
    loading: boolean;
    error: string | null;

    fetchActiveRide: () => Promise<void>;
    createRide: (data: any) => Promise<void>;
    getRide: (id: string) => Promise<void>;
    cancelRide: (id: string) => Promise<void>;
    subscribeToRideUpdates: () => void;
}

export const useRideStore = create<RideStore>((set, get) => ({
    currentRide: null,
    rides: [],
    loading: false,
    error: null,

    fetchActiveRide: async () => {
        try {
            const response = await api.get('/rides/rider/active');
            if (response.data.data) {
                set({ currentRide: response.data.data });
                console.log('✅ Restored active ride:', response.data.data.id);
            }
        } catch (error: any) {
            console.error('❌ Failed to fetch active ride:', error);
        }
    },

    createRide: async (data: any) => {
        set({ loading: true, error: null });
        try {
            const response = await api.post('/rides', data, {
                headers: {
                    'Idempotency-Key': `ride-${Date.now()}-${Math.random()}`,
                },
            });

            const rideId = response.data.data.rideId;

            // Poll for ride updates
            const pollRide = async () => {
                const rideResponse = await api.get(`/rides/${rideId}`);
                set({ currentRide: rideResponse.data.data, loading: false });
            };

            pollRide();
            const interval = setInterval(pollRide, 2000);

            // Stop polling after 30 seconds
            setTimeout(() => clearInterval(interval), 30000);
        } catch (error: any) {
            set({
                error: error.response?.data?.error || 'Failed to create ride',
                loading: false,
            });
            throw error;
        }
    },

    getRide: async (id: string) => {
        set({ loading: true, error: null });
        try {
            const response = await api.get(`/rides/${id}`);
            set({ currentRide: response.data.data, loading: false });
        } catch (error: any) {
            set({
                error: error.response?.data?.error || 'Failed to fetch ride',
                loading: false,
            });
        }
    },

    cancelRide: async (id: string) => {
        try {
            await api.patch(`/rides/${id}/cancel`);
            set({ currentRide: null });
        } catch (error: any) {
            set({ error: error.response?.data?.error || 'Failed to cancel ride' });
            throw error;
        }
    },

    subscribeToRideUpdates: () => {
        wsService.on('RIDE_ASSIGNED', (data) => {
            const { currentRide } = get();
            if (currentRide) {
                get().getRide(currentRide.id);
            }
        });

        wsService.on('TRIP_STARTED', (data) => {
            const { currentRide } = get();
            if (currentRide) {
                get().getRide(currentRide.id);
            }
        });

        wsService.on('TRIP_COMPLETED', (data) => {
            const { currentRide } = get();
            if (currentRide) {
                get().getRide(currentRide.id);
            }
        });
    },
}));
