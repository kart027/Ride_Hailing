import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import './Auth.css';

const RegisterDriver: React.FC = () => {
    const navigate = useNavigate();
    const { registerDriver, loading, error } = useAuthStore();

    const [formData, setFormData] = useState({
        email: '',
        password: '',
        name: '',
        phone: '',
        vehicleTier: 'ECONOMY',
        vehicleNumber: '',
        vehicleModel: '',
        licenseNumber: '',
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value,
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        try {
            await registerDriver(formData);
            navigate('/dashboard');
        } catch (error) {
            // Error handled by store
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-container">
                <div className="auth-card card fade-in">
                    <div className="auth-header">
                        <h1>🚗 RideShare Driver</h1>
                        <p>Create your driver account</p>
                    </div>

                    <form onSubmit={handleSubmit} className="auth-form">
                        {error && (
                            <div className="error-message">
                                ⚠️ {error}
                            </div>
                        )}

                        <h3 style={{ marginTop: 0, marginBottom: '1rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                            Personal Information
                        </h3>

                        <div className="form-group">
                            <label>Full Name</label>
                            <input
                                type="text"
                                name="name"
                                className="input"
                                value={formData.name}
                                onChange={handleChange}
                                placeholder="Enter your full name"
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>Email Address</label>
                            <input
                                type="email"
                                name="email"
                                className="input"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="Enter your email"
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>Phone Number</label>
                            <input
                                type="tel"
                                name="phone"
                                className="input"
                                value={formData.phone}
                                onChange={handleChange}
                                placeholder="+1234567890"
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>Password</label>
                            <input
                                type="password"
                                name="password"
                                className="input"
                                value={formData.password}
                                onChange={handleChange}
                                placeholder="Create a password"
                                required
                                minLength={6}
                            />
                        </div>

                        <h3 style={{ marginTop: '1.5rem', marginBottom: '1rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                            Vehicle Information
                        </h3>

                        <div className="form-group">
                            <label>Vehicle Tier</label>
                            <select
                                name="vehicleTier"
                                className="input"
                                value={formData.vehicleTier}
                                onChange={handleChange}
                                required
                            >
                                <option value="ECONOMY">Economy - ₹12/km</option>
                                <option value="PREMIUM">Premium - ₹18/km</option>
                                <option value="LUXURY">Luxury - ₹25/km</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Vehicle Model</label>
                            <input
                                type="text"
                                name="vehicleModel"
                                className="input"
                                value={formData.vehicleModel}
                                onChange={handleChange}
                                placeholder="e.g., Toyota Camry"
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>Vehicle Number</label>
                            <input
                                type="text"
                                name="vehicleNumber"
                                className="input"
                                value={formData.vehicleNumber}
                                onChange={handleChange}
                                placeholder="e.g., ABC-1234"
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>License Number</label>
                            <input
                                type="text"
                                name="licenseNumber"
                                className="input"
                                value={formData.licenseNumber}
                                onChange={handleChange}
                                placeholder="e.g., DL12345678"
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            className="btn btn-primary"
                            style={{ width: '100%', marginTop: '1rem' }}
                            disabled={loading}
                        >
                            {loading ? 'Creating Account...' : 'Register as Driver'}
                        </button>
                    </form>

                    <div className="auth-footer">
                        <p>
                            Already have an account?{' '}
                            <a href="/login" className="link">Login</a>
                        </p>
                        <p>
                            Want to ride?{' '}
                            <a href="/register" className="link">Register as Rider</a>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default RegisterDriver;
