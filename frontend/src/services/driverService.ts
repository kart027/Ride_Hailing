import api from '../services/api';

export interface DriverLocation {
    latitude: number;
    longitude: number;
}

export interface DriverStatus {
    status: 'AVAILABLE' | 'ON_TRIP' | 'OFFLINE';
}

export const driverService = {
    updateLocation: async (driverId: string, location: DriverLocation) => {
        const response = await api.post(`/drivers/${driverId}/location`, location);
        return response.data;
    },

    updateStatus: async (driverId: string, status: DriverStatus) => {
        const response = await api.patch(`/drivers/${driverId}/status`, status);
        return response.data;
    },

    acceptRide: async (driverId: string, rideId: string) => {
        const response = await api.post(`/drivers/${driverId}/accept`, { rideId });
        return response.data;
    },

    rejectRide: async (driverId: string, rideId: string) => {
        const response = await api.post(`/drivers/${driverId}/reject`, { rideId });
        return response.data;
    },

    getActiveRide: async () => {
        const response = await api.get('/drivers/active');
        return response.data.data;
    },

    getDriver: async (driverId: string) => {
        const response = await api.get(`/drivers/${driverId}`);
        return response.data.data;
    },
};

export const tripService = {
    startTrip: async (rideId: string) => {
        const response = await api.post('/trips/start', { rideId });
        return response.data;
    },

    endTrip: async (tripId: string, endLat: number, endLng: number) => {
        const response = await api.post(`/trips/${tripId}/end`, { endLat, endLng });
        return response.data;
    },

    getTrip: async (tripId: string) => {
        const response = await api.get(`/trips/${tripId}`);
        return response.data.data;
    },
};
