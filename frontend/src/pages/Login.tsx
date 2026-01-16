import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import './Auth.css';

const Login: React.FC = () => {
    const navigate = useNavigate();
    const { login, loading, error } = useAuthStore();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        console.log('🔵 Login form submitted', { email, hasPassword: !!password });

        if (!email || !password) {
            console.warn('⚠️ Missing email or password');
            return;
        }

        try {
            console.log('🔑 Calling login...');
            await login(email, password);
            console.log('✅ Login successful, navigating to dashboard');
            navigate('/dashboard');
        } catch (error) {
            console.error('❌ Login error:', error);
            // Error is handled by store
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-container">
                <div className="auth-card card fade-in">
                    <div className="auth-header">
                        <h1>🚗 RideShare</h1>
                        <p>Welcome back! Please login to your account.</p>
                    </div>

                    <form onSubmit={handleSubmit} className="auth-form">
                        {error && (
                            <div className="error-message">
                                ⚠️ {error}
                            </div>
                        )}

                        <div className="form-group">
                            <label>Email Address</label>
                            <input
                                type="email"
                                className="input"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="Enter your email"
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>Password</label>
                            <input
                                type="password"
                                className="input"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Enter your password"
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            className="btn btn-primary"
                            style={{ width: '100%' }}
                            disabled={loading}
                        >
                            {loading ? 'Logging in...' : 'Login'}
                        </button>
                    </form>

                    <div className="auth-footer">
                        <p>
                            Don't have an account?{' '}
                            <a href="/register" className="link">Register as Rider</a>
                            {' or '}
                            <a href="/register-driver" className="link">Register as Driver</a>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;
