import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import Login from './pages/Login';
import RegisterRider from './pages/RegisterRider';
import RegisterDriver from './pages/RegisterDriver';
import RiderDashboard from './pages/RiderDashboard';
import DriverDashboard from './pages/DriverDashboard';
import './styles/global.css';

const PrivateRoute: React.FC<{ children: React.ReactElement; role?: string }> = ({ children, role }) => {
    const { isAuthenticated, user } = useAuthStore();

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    if (role && user?.role !== role) {
        return <Navigate to="/dashboard" replace />;
    }

    return children;
};

const App: React.FC = () => {
    const { loadUser, user, checkingSession } = useAuthStore();

    useEffect(() => {
        loadUser();
    }, []);

    // Show loading spinner while checking session
    if (checkingSession) {
        return (
            <div style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                height: '100vh',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
            }}>
                <div style={{
                    fontSize: '3rem',
                    animation: 'spin 1s linear infinite'
                }}>
                    🚗
                </div>
            </div>
        );
    }

    return (
        <Router>
            <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<RegisterRider />} />
                <Route path="/register-driver" element={<RegisterDriver />} />

                <Route
                    path="/dashboard"
                    element={
                        <PrivateRoute>
                            {user?.role === 'DRIVER' ? <DriverDashboard /> : <RiderDashboard />}
                        </PrivateRoute>
                    }
                />

                <Route
                    path="/rider"
                    element={
                        <PrivateRoute role="RIDER">
                            <RiderDashboard />
                        </PrivateRoute>
                    }
                />

                <Route
                    path="/driver"
                    element={
                        <PrivateRoute role="DRIVER">
                            <DriverDashboard />
                        </PrivateRoute>
                    }
                />

                <Route path="/" element={<Navigate to="/dashboard" replace />} />
            </Routes>
        </Router>
    );
};

export default App;
