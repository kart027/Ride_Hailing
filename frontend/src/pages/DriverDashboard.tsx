import React, { useEffect, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { driverService, tripService } from '../services/driverService';
import wsService from '../services/websocket';
import './DriverDashboard.css';

const DriverDashboard: React.FC = () => {
    const { user, logout } = useAuthStore();
    const [status, setStatus] = useState<'AVAILABLE' | 'ON_TRIP' | 'OFFLINE'>('OFFLINE');

    // State for multiple incoming requests
    const [rideRequests, setRideRequests] = useState<any[]>([]);

    // State for the active accepted ride/trip
    const [activeRide, setActiveRide] = useState<any>(null);

    const [isOnline, setIsOnline] = useState(false);
    const [earnings, setEarnings] = useState(0);

    useEffect(() => {
        // Subscribe to NEW ride requests
        wsService.on('RIDE_REQUEST', (data) => {
            console.log('🚗 RIDE_REQUEST received:', data);

            setRideRequests((prev) => {
                // Avoid duplicates
                if (prev.find(r => r.rideId === data.data.rideId)) return prev;

                return [...prev, {
                    ...data.data,
                    receivedAt: Date.now(),
                    timeRemaining: 30, // Local timer for UI
                }];
            });
        });

        // Subscribe to RIDE_TAKEN (remove from list)
        wsService.on('RIDE_TAKEN', (data) => {
            console.log('❌ RIDE_TAKEN received:', data);
            setRideRequests((prev) => prev.filter(r => r.rideId !== data.data.rideId));
        });

        // Subscribe to RIDE_ASSIGNED (when WE accept)
        wsService.on('RIDE_ASSIGNED', (data) => {
            // Handled in accept promise mostly, but good for sync
            if (activeRide && activeRide.rideId === data.data.rideId) {
                setActiveRide({ ...activeRide, status: 'ASSIGNED' });
            }
        });

        return () => {
            // Cleanup listeners
        };
    }, [activeRide]);

    // Timer effect for requests
    useEffect(() => {
        const timer = setInterval(() => {
            setRideRequests(prev => prev.map(req => {
                const remaining = req.timeRemaining - 1;
                return { ...req, timeRemaining: remaining };
            }).filter(req => req.timeRemaining > 0)); // Remove expired
        }, 1000);

        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const restoreState = async () => {
            if (!user?.driverId) return;

            try {
                // 1. Get active ride (highest priority)
                const fetchedRide = await driverService.getActiveRide();
                if (fetchedRide) {
                    console.log('✅ Restored active driver ride:', fetchedRide);
                    setActiveRide({
                        rideId: fetchedRide.id,
                        pickupAddress: fetchedRide.pickupAddress,
                        destinationAddress: fetchedRide.destinationAddress,
                        estimatedFare: fetchedRide.estimatedFare,
                        status: fetchedRide.status,
                        tripId: fetchedRide.trip?.id,
                        tripStarted: fetchedRide.status === 'IN_PROGRESS',
                        rider: fetchedRide.rider,
                    });
                    setStatus('ON_TRIP');
                    setIsOnline(true);
                    return; // Stop here if on trip
                }

                // 2. If no active ride, get current driver status
                const driverData = await driverService.getDriver(user.driverId);
                if (driverData) {
                    console.log('✅ Restored driver status:', driverData.status);
                    setStatus(driverData.status);
                    setIsOnline(driverData.status !== 'OFFLINE');

                    // If AVAILABLE, trigger a sync (updateLocation + updateStatus) to fetch pending rides
                    // This handles the case where driver logs in/refreshes while a ride is already pending
                    if (driverData.status === 'AVAILABLE' && navigator.geolocation) {
                        navigator.geolocation.getCurrentPosition(async (pos) => {
                            try {
                                await driverService.updateLocation(user.driverId!, {
                                    latitude: pos.coords.latitude,
                                    longitude: pos.coords.longitude,
                                });
                                // Re-sending AVAILABLE status triggers the backend sync logic
                                await driverService.updateStatus(user.driverId!, { status: 'AVAILABLE' });
                                console.log('🔄 Triggered sync on restore');
                            } catch (err) {
                                console.error('Failed to sync on restore:', err);
                            }
                        }, (err) => console.error('GPS error on restore:', err));
                    }
                }

            } catch (error) {
                console.error('❌ Failed to restore driver state:', error);
            }
        };

        restoreState();
    }, [user?.driverId]);

    // Location tracking (same as before)
    useEffect(() => {
        if (isOnline && user?.driverId) {
            const interval = setInterval(() => {
                if (navigator.geolocation) {
                    navigator.geolocation.getCurrentPosition(
                        (position) => {
                            driverService.updateLocation(user.driverId!, {
                                latitude: position.coords.latitude,
                                longitude: position.coords.longitude,
                            });
                        },
                        (error) => console.error('GPS error:', error)
                    );
                }
            }, 5000);
            return () => clearInterval(interval);
        }
    }, [isOnline, user?.driverId]);

    const handleToggleOnline = async () => {
        if (!user?.driverId) return;
        const newStatus = isOnline ? 'OFFLINE' : 'AVAILABLE';

        try {
            // If going ONLINE, ensure location is updated FIRST so backend sync works
            if (newStatus === 'AVAILABLE' && navigator.geolocation) {
                await new Promise<void>((resolve) => {
                    navigator.geolocation.getCurrentPosition(
                        async (pos) => {
                            try {
                                await driverService.updateLocation(user.driverId!, {
                                    latitude: pos.coords.latitude,
                                    longitude: pos.coords.longitude,
                                });
                                console.log('📍 Initial location updated for sync');
                            } catch (e) {
                                console.error('Failed to update initial location:', e);
                            }
                            resolve();
                        },
                        (err) => {
                            console.error('GPS error during toggle:', err);
                            resolve();
                        },
                        { enableHighAccuracy: true, timeout: 5000 }
                    );
                });
            }

            // Update status AFTER location is set
            await driverService.updateStatus(user.driverId, { status: newStatus });
            setStatus(newStatus);
            setIsOnline(newStatus === 'AVAILABLE');

        } catch (error) {
            console.error('Failed to update status:', error);
            alert('Failed to go online. Please check your connection.');
        }
    };

    const handleAcceptRide = async (request: any) => {
        if (status === 'ON_TRIP') return;

        try {
            await driverService.acceptRide(user?.driverId!, request.rideId);

            // Move from request list to active ride
            setActiveRide({
                ...request,
                status: 'ASSIGNED',
            });
            setRideRequests([]); // Clear warnings/other requests
            setStatus('ON_TRIP');
        } catch (error: any) {
            console.error('Accept failed:', error);
            alert(error.response?.data?.error || 'Failed to accept');
            // Remove from list if failed (likely taken)
            setRideRequests(prev => prev.filter(r => r.rideId !== request.rideId));
        }
    };

    const handleRejectRide = (rideId: string) => {
        // In broadcast mode, declining is just hiding it locally
        // We don't need to notify backend unless we want to track 'rejections' for analytics
        // And we definitely shouldn't delete the global offer key
        setRideRequests(prev => prev.filter(r => r.rideId !== rideId));
    };

    const handleStartTrip = async () => {
        if (!activeRide) return;
        try {
            const result = await tripService.startTrip(activeRide.rideId);
            setActiveRide({ ...activeRide, tripStarted: true, tripId: result.data.tripId });
        } catch (error: any) {
            alert('Failed to start trip');
        }
    };

    const handleEndTrip = async () => {
        if (!activeRide?.tripId) return;
        try {
            const result = await tripService.endTrip(activeRide.tripId, 28.5562, 77.1000); // Mock loc
            setEarnings(prev => prev + result.data.fareBreakdown.totalFare);
            setActiveRide(null);
            setStatus('AVAILABLE');
        } catch (error) {
            alert('Failed to end trip');
        }
    };

    return (
        <div className="dashboard">
            <header className="dashboard-header glass">
                <div className="container">
                    <div className="header-content">
                        <h1 className="brand">🚗 RideShare Driver</h1>
                        <div className="user-info">
                            <span>{user?.name} ({status})</span>
                            <button onClick={logout} className="btn btn-outline">Logout</button>
                        </div>
                    </div>
                </div>
            </header>

            <div className="dashboard-main container">
                <div className="stats-grid">
                    <div className="card stat-card">
                        <div className="stat-label">Earnings</div>
                        <div className="stat-value">₹{earnings.toFixed(2)}</div>
                    </div>
                    <div className="card stat-card">
                        <div className="stat-label">Status</div>
                        <div className="stat-value">{isOnline ? '🟢 Online' : '🔴 Offline'}</div>
                    </div>
                </div>

                <div className="driver-controls">
                    {!activeRide && (
                        <button
                            onClick={handleToggleOnline}
                            className={`btn ${isOnline ? 'btn-danger' : 'btn-success'}`}
                            style={{ width: '100%', marginBottom: '1rem' }}
                        >
                            {isOnline ? 'Go Offline' : 'Go Online'}
                        </button>
                    )}

                    {/* Pending Requests List */}
                    {!activeRide && isOnline && (
                        <div className="requests-list">
                            <h3>Ride Requests ({rideRequests.length})</h3>
                            {rideRequests.length === 0 ? (
                                <p className="text-muted">Waiting for rides...</p>
                            ) : (
                                rideRequests.map(req => (
                                    <div key={req.rideId} className="card ride-request-card fade-in">
                                        <div className="timer-bar">
                                            <div
                                                className="timer-progress"
                                                style={{ width: `${(req.timeRemaining / 30) * 100}%` }}
                                            ></div>
                                        </div>
                                        <div className="request-details">
                                            <p><strong>📍 Pickup:</strong> {req.pickupAddress}</p>
                                            <p><strong>🏁 Dest:</strong> {req.destinationAddress || 'Set via Map'}</p>
                                            <p><strong>💰 Fare:</strong> ₹{req.estimatedFare}</p>
                                        </div>
                                        <div className="action-buttons">
                                            <button onClick={() => handleAcceptRide(req)} className="btn btn-primary">Accept</button>
                                            <button onClick={() => handleRejectRide(req.rideId)} className="btn btn-outline">Decline</button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    )}

                    {/* Active Ride View */}
                    {activeRide && (
                        <div className="card active-ride-card fade-in">
                            <h3>
                                {activeRide.tripStarted ? '🚀 On Trip' : '🚖 Ride Accepted'}
                            </h3>
                            <div className="request-details">
                                <p><strong>Passenger:</strong> {activeRide.rider?.name}</p>
                                <p><strong>Pickup:</strong> {activeRide.pickupAddress}</p>
                                <p><strong>Dest:</strong> {activeRide.destinationAddress}</p>
                            </div>

                            {!activeRide.tripStarted ? (
                                <button onClick={handleStartTrip} className="btn btn-secondary" style={{ width: '100%' }}>
                                    Start Trip
                                </button>
                            ) : (
                                <button onClick={handleEndTrip} className="btn btn-danger" style={{ width: '100%' }}>
                                    End Trip
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default DriverDashboard;
