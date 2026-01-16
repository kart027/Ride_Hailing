import React, { useEffect, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { useRideStore } from '../store/rideStore';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import './RiderDashboard.css';

// Fix Leaflet default marker icon
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

import paymentService from '../services/paymentService';

const RiderDashboard: React.FC = () => {
    // ... existing hooks
    const { user, logout } = useAuthStore();
    const { currentRide, createRide, cancelRide, loading, subscribeToRideUpdates, fetchActiveRide } = useRideStore();

    // Dynamic location states
    const [pickupAddress, setPickupAddress] = useState('');
    const [pickupLat, setPickupLat] = useState<number | null>(null);
    const [pickupLng, setPickupLng] = useState<number | null>(null);
    const [destinationAddress, setDestinationAddress] = useState('');
    const [destinationLat, setDestinationLat] = useState<number | null>(null);
    const [destinationLng, setDestinationLng] = useState<number | null>(null);
    const [tier, setTier] = useState('ECONOMY');
    const [gettingLocation, setGettingLocation] = useState(false);

    // Destination search autocomplete
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [showResults, setShowResults] = useState(false);
    const [searchingAddress, setSearchingAddress] = useState(false);

    useEffect(() => {
        subscribeToRideUpdates();
        fetchActiveRide(); // Restore ride state on page load
    }, []);

    // Debounced search for destination
    useEffect(() => {
        if (destinationAddress.length < 3) {
            setSearchResults([]);
            return;
        }

        const timer = setTimeout(async () => {
            setSearchingAddress(true);
            try {
                const response = await fetch(
                    `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(destinationAddress)}&limit=5`
                );
                const data = await response.json();
                setSearchResults(data);
                setShowResults(true);
            } catch (error) {
                console.error('Address search error:', error);
            } finally {
                setSearchingAddress(false);
            }
        }, 500); // 500ms debounce

        return () => clearTimeout(timer);
    }, [destinationAddress]);

    // Payment state
    const [processingPayment, setProcessingPayment] = useState(false);

    const handleGetCurrentLocation = () => {
        if (!navigator.geolocation) {
            alert('Geolocation is not supported by your browser');
            return;
        }

        setGettingLocation(true);
        navigator.geolocation.getCurrentPosition(
            (position) => {
                setPickupLat(position.coords.latitude);
                setPickupLng(position.coords.longitude);
                setPickupAddress(`Current Location (${position.coords.latitude.toFixed(4)}, ${position.coords.longitude.toFixed(4)})`);
                setGettingLocation(false);
                console.log('📍 Current location set:', position.coords);
            },
            (error) => {
                console.error('GPS error:', error);
                alert('Unable to get your location. Please enter manually.');
                setGettingLocation(false);
            },
            { enableHighAccuracy: true, timeout: 5000 }
        );
    };

    const handleSelectDestination = (place: any) => {
        setDestinationLat(parseFloat(place.lat));
        setDestinationLng(parseFloat(place.lon));
        setDestinationAddress(place.display_name);
        setShowResults(false);
        console.log('📍 Destination selected:', { lat: place.lat, lon: place.lon, name: place.display_name });
    };

    const handleMapClick = (e: any) => {
        const { lat, lng } = e.latlng;
        setDestinationLat(lat);
        setDestinationLng(lng);
        setDestinationAddress(`Selected Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
        console.log('📍 Destination set via map click:', { lat, lng });
    };

    const handleCreateRide = async () => {
        // Check if already has an active ride
        if (currentRide) {
            alert('You already have an active ride. Please cancel it first or wait for completion.');
            return;
        }

        // Validate inputs
        if (!pickupLat || !pickupLng || !pickupAddress) {
            alert('Please set your pickup location');
            return;
        }

        if (!destinationAddress) {
            alert('Please enter destination address');
            return;
        }

        try {
            await createRide({
                pickupLat,
                pickupLng,
                pickupAddress,
                destinationLat,
                destinationLng,
                destinationAddress,
                tier,
            });
        } catch (error) {
            console.error('Failed to create ride:', error);
            alert('Failed to create ride. Please try again.');
        }
    };

    const handleCancelRide = async () => {
        if (currentRide) {
            try {
                await cancelRide(currentRide.id);
            } catch (error) {
                console.error('Failed to cancel ride:', error);
            }
        }
    };

    const getStatusBadge = (status: string) => {
        const badges: any = {
            PENDING: 'badge-warning',
            ASSIGNED: 'badge-primary',
            IN_PROGRESS: 'badge-secondary',
            COMPLETED: 'badge-success',
            CANCELLED: 'badge-danger',
            TIMEOUT: 'badge-danger',
        };

        return <span className={`badge ${badges[status] || 'badge-primary'}`}>{status}</span>;
    };

    const handlePayment = async () => {
        if (!currentRide) return;
        setProcessingPayment(true);
        try {
            await paymentService.createPayment(currentRide.id, 'CREDIT_CARD');
            alert('Payment Successful! Thank you for riding.');
            // Refresh page or update status (ideally store should handle "PAID" status or clear ride)
            // For now, we just clear the ride to reset the flow
            // useRideStore.setState({ currentRide: null }); // Direct state manipulation or add a clear function
            // Actually, let's just reload the active ride which might be gone or updated
            window.location.reload();
        } catch (error: any) {
            console.error('Payment failed:', error);
            alert(error.response?.data?.error || 'Payment failed');
        } finally {
            setProcessingPayment(false);
        }
    };

    // ... existing handlers

    return (
        <div className="dashboard">
            {/* ... header ... */}
            <header className="dashboard-header glass">
                <div className="container">
                    <div className="header-content">
                        <h1 className="brand">🚗 RideShare</h1>
                        <div className="user-info">
                            <span>Welcome, <strong>{user?.name}</strong></span>
                            <button onClick={logout} className="btn btn-outline">Logout</button>
                        </div>
                    </div>
                </div>
            </header>

            <div className="dashboard-main container">
                <div className="dashboard-grid">
                    {/* Left Panel - Ride Form */}
                    <div className="panel">
                        <div className="card fade-in">
                            <h2 className="panel-title">Request a Ride</h2>

                            {!currentRide ? (
                                <div className="ride-form">
                                    {/* ... form inputs ... */}
                                    <div className="form-group">
                                        <label>Pickup Location</label>
                                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                            <input
                                                type="text"
                                                className="input"
                                                value={pickupAddress}
                                                onChange={(e) => setPickupAddress(e.target.value)}
                                                placeholder="Enter pickup address or use current location"
                                                style={{ flex: 1 }}
                                            />
                                            <button
                                                type="button"
                                                onClick={handleGetCurrentLocation}
                                                className="btn btn-secondary"
                                                disabled={gettingLocation}
                                                style={{ whiteSpace: 'nowrap' }}
                                            >
                                                {gettingLocation ? '🔄 Getting...' : '📍 Current Location'}
                                            </button>
                                        </div>
                                        {pickupLat && pickupLng && (
                                            <small style={{ color: 'var(--gray)', marginTop: '0.25rem', display: 'block' }}>
                                                Coordinates: {pickupLat.toFixed(4)}, {pickupLng.toFixed(4)}
                                            </small>
                                        )}
                                    </div>

                                    <div className="form-group" style={{ position: 'relative' }}>
                                        <label>Destination</label>
                                        <input
                                            type="text"
                                            className="input"
                                            value={destinationAddress}
                                            onChange={(e) => setDestinationAddress(e.target.value)}
                                            onFocus={() => searchResults.length > 0 && setShowResults(true)}
                                            placeholder="Search for destination..."
                                        />
                                        {searchingAddress && (
                                            <div style={{ fontSize: '0.75rem', color: 'var(--gray)', marginTop: '0.25rem' }}>
                                                🔍 Searching...
                                            </div>
                                        )}
                                        {showResults && searchResults.length > 0 && (
                                            <div style={{
                                                position: 'absolute',
                                                top: '100%',
                                                left: 0,
                                                right: 0,
                                                background: 'var(--white)',
                                                border: '1px solid var(--gray-light)',
                                                borderRadius: 'var(--radius-sm)',
                                                maxHeight: '200px',
                                                overflowY: 'auto',
                                                zIndex: 1000,
                                                boxShadow: 'var(--shadow-md)',
                                                marginTop: '0.25rem'
                                            }}>
                                                {searchResults.map((result, index) => (
                                                    <div
                                                        key={index}
                                                        onClick={() => handleSelectDestination(result)}
                                                        style={{
                                                            padding: '0.75rem',
                                                            cursor: 'pointer',
                                                            borderBottom: index < searchResults.length - 1 ? '1px solid var(--gray-light)' : 'none',
                                                            transition: 'background 0.2s'
                                                        }}
                                                        onMouseEnter={(e) => e.currentTarget.style.background = 'var(--background)'}
                                                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                                    >
                                                        <div style={{ fontSize: '0.875rem', fontWeight: 500 }}>
                                                            📍 {result.display_name}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                        {destinationLat && destinationLng && (
                                            <small style={{ color: 'var(--gray)', marginTop: '0.25rem', display: 'block' }}>
                                                Coordinates: {destinationLat.toFixed(4)}, {destinationLng.toFixed(4)}
                                            </small>
                                        )}
                                    </div>

                                    <div className="form-group">
                                        <label>Vehicle Tier</label>
                                        <select
                                            className="input"
                                            value={tier}
                                            onChange={(e) => setTier(e.target.value)}
                                        >
                                            <option value="ECONOMY">Economy - ₹12/km</option>
                                            <option value="PREMIUM">Premium - ₹18/km</option>
                                            <option value="LUXURY">Luxury - ₹25/km</option>
                                        </select>
                                    </div>

                                    <button
                                        onClick={handleCreateRide}
                                        className="btn btn-primary"
                                        disabled={loading}
                                        style={{ width: '100%' }}
                                    >
                                        {loading ? 'Requesting...' : '🚖 Request Ride'}
                                    </button>
                                </div>
                            ) : (
                                <div className="ride-status fade-in">
                                    <div className="status-header">
                                        <h3>Current Ride</h3>
                                        {getStatusBadge(currentRide.status)}
                                    </div>

                                    <div className="status-details">
                                        <div className="detail-item">
                                            <span className="detail-label">Pickup:</span>
                                            <span>{currentRide.pickupAddress}</span>
                                        </div>

                                        <div className="detail-item">
                                            <span className="detail-label">Destination:</span>
                                            <span>{currentRide.destinationAddress}</span>
                                        </div>

                                        <div className="detail-item">
                                            <span className="detail-label">Estimated Fare:</span>
                                            <span className="fare">₹{currentRide.estimatedFare}</span>
                                        </div>

                                        {currentRide.surgeMultiplier > 1 && (
                                            <div className="surge-notice">
                                                ⚡ Surge Pricing: {currentRide.surgeMultiplier}x
                                            </div>
                                        )}

                                        {currentRide.driver && (
                                            <div className="driver-info">
                                                <h4>Driver Assigned</h4>
                                                <p><strong>{currentRide.driver.user.name}</strong></p>
                                                <p>📱 {currentRide.driver.user.phone}</p>
                                                <p>🚗 {currentRide.driver.vehicleModel}</p>
                                                <p>⭐ Rating: {currentRide.driver.rating.toFixed(1)}/5.0</p>
                                            </div>
                                        )}
                                    </div>

                                    {(currentRide.status === 'PENDING' || currentRide.status === 'ASSIGNED') && (
                                        <button
                                            onClick={handleCancelRide}
                                            className="btn btn-outline"
                                            style={{ width: '100%', marginTop: '1rem', borderColor: 'var(--danger)', color: 'var(--danger)' }}
                                        >
                                            Cancel Ride
                                        </button>
                                    )}

                                    {currentRide.status === 'COMPLETED' && (
                                        <div className="payment-section" style={{ marginTop: '1rem', padding: '1rem', background: '#f0fff4', borderRadius: '8px', border: '1px solid #c6f6d5' }}>
                                            <h4 style={{ color: '#2f855a', marginBottom: '0.5rem' }}>✅ Trip Completed</h4>
                                            <p style={{ marginBottom: '1rem' }}>Please complete your payment.</p>
                                            <button
                                                onClick={handlePayment}
                                                className="btn btn-success"
                                                disabled={processingPayment}
                                                style={{ width: '100%' }}
                                            >
                                                {processingPayment ? 'Processing...' : `Pay ₹${currentRide.estimatedFare}`}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right Panel - Map */}
                    <div className="panel">
                        <div className="card fade-in">
                            <h2 className="panel-title">Live Map</h2>
                            <MapContainer
                                center={[pickupLat || 12.9316, pickupLng || 77.6099]} // Default to Bangalore if no pickup set
                                zoom={13}
                                style={{ height: '500px', width: '100%', borderRadius: 'var(--radius-md)' }}
                            >
                                <TileLayer
                                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                                />

                                {pickupLat && pickupLng && (
                                    <Marker position={[pickupLat, pickupLng]}>
                                        <Popup>Pickup Location</Popup>
                                    </Marker>
                                )}

                                {destinationLat && destinationLng && (
                                    <Marker position={[destinationLat, destinationLng]}>
                                        <Popup>Destination</Popup>
                                    </Marker>
                                )}

                                {pickupLat && pickupLng && destinationLat && destinationLng && (
                                    <Polyline
                                        positions={[
                                            [pickupLat, pickupLng],
                                            [destinationLat, destinationLng],
                                        ]}
                                        color="blue"
                                        opacity={0.7}
                                    />
                                )}
                            </MapContainer>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default RiderDashboard;
