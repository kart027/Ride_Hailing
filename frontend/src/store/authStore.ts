import { create } from 'zustand';
import api from '../services/api';
import wsService from '../services/websocket';

interface User {
    userId: string;
    driverId?: string;
    name: string;
    email: string;
    role: string;
    token: string;
}

interface AuthStore {
    user: User | null;
    isAuthenticated: boolean;
    loading: boolean;
    checkingSession: boolean; // New state for initial session check
    error: string | null;

    login: (email: string, password: string) => Promise<void>;
    register: (data: any) => Promise<void>;
    registerDriver: (data: any) => Promise<void>;
    logout: () => void;
    loadUser: () => Promise<void>;
}

export const useAuthStore = create<AuthStore>((set) => ({
    user: null,
    isAuthenticated: false,
    loading: false, // Default to false, used for form actions
    checkingSession: true, // Default to true for initial load
    error: null,

    login: async (email: string, password: string) => {
        set({ loading: true, error: null });
        try {
            const response = await api.post('/auth/login', { email, password });
            const userData = response.data.data;

            localStorage.setItem('authToken', userData.token);
            set({ user: userData, isAuthenticated: true, loading: false });

            // Connect WebSocket
            wsService.connect(userData.token);
        } catch (error: any) {
            set({
                error: error.response?.data?.error || 'Login failed',
                loading: false,
            });
            throw error;
        }
    },

    register: async (data: any) => {
        set({ loading: true, error: null });
        try {
            const response = await api.post('/auth/register', data);
            const userData = response.data.data;

            localStorage.setItem('authToken', userData.token);
            set({ user: userData, isAuthenticated: true, loading: false });

            wsService.connect(userData.token);
        } catch (error: any) {
            set({
                error: error.response?.data?.error || 'Registration failed',
                loading: false,
            });
            throw error;
        }
    },

    registerDriver: async (data: any) => {
        set({ loading: true, error: null });
        try {
            const response = await api.post('/auth/register-driver', data);
            const userData = response.data.data;

            localStorage.setItem('authToken', userData.token);
            set({ user: userData, isAuthenticated: true, loading: false });

            wsService.connect(userData.token);
        } catch (error: any) {
            set({
                error: error.response?.data?.error || 'Driver registration failed',
                loading: false,
            });
            throw error;
        }
    },

    logout: () => {
        localStorage.removeItem('authToken');
        wsService.disconnect();
        set({ user: null, isAuthenticated: false });
    },

    loadUser: async () => {
        const token = localStorage.getItem('authToken');

        if (!token) {
            console.log('🔓 No token found, user not logged in');
            set({ checkingSession: false }); // Done checking
            return;
        }

        console.log('🔑 Token found, restoring session...');

        try {
            const response = await api.get('/auth/me');
            set({ user: response.data.data, isAuthenticated: true, checkingSession: false });

            wsService.connect(token);

            console.log('✅ Session restored successfully:', response.data.data.email);
        } catch (error) {
            console.log('❌ Token expired or invalid, clearing session');
            localStorage.removeItem('authToken');
            set({ user: null, isAuthenticated: false, checkingSession: false });
        }
    },
}));
