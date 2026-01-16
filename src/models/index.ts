// Central export for all models
import User from './User';
import Driver from './Driver';
import Ride from './Ride';
import Trip from './Trip';
import Payment from './Payment';

// Export all models
export { User, Driver, Ride, Trip, Payment };

// Export types and enums
export { UserRole } from './User';
export { DriverStatus, VehicleTier } from './Driver';
export { RideStatus } from './Ride';
export { PaymentStatus } from './Payment';

// Initialize all associations here
// (Already defined in individual model files)

// Define associations that cause circular dependencies here
Ride.hasOne(Trip, { foreignKey: 'rideId', as: 'trip' });

export default {
    User,
    Driver,
    Ride,
    Trip,
    Payment,
};
