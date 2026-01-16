import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';
import User from './User';

export enum DriverStatus {
    AVAILABLE = 'AVAILABLE',
    ON_TRIP = 'ON_TRIP',
    OFFLINE = 'OFFLINE',
}

export enum VehicleTier {
    ECONOMY = 'ECONOMY',
    PREMIUM = 'PREMIUM',
    LUXURY = 'LUXURY',
}

interface DriverAttributes {
    id: string;
    userId: string;
    vehicleTier: VehicleTier;
    vehicleNumber: string;
    vehicleModel: string;
    licenseNumber: string;
    status: DriverStatus;
    rating: number;
    totalTrips: number;
    currentLocationLat: number | null;
    currentLocationLng: number | null;
    currentLocationUpdatedAt: Date | null;
    createdAt?: Date;
    updatedAt?: Date;
}

interface DriverCreationAttributes extends Optional<DriverAttributes, 'id' | 'status' | 'rating' | 'totalTrips' | 'currentLocationLat' | 'currentLocationLng' | 'currentLocationUpdatedAt' | 'createdAt' | 'updatedAt'> { }

export class Driver extends Model<DriverAttributes, DriverCreationAttributes> implements DriverAttributes {
    declare id: string;
    declare userId: string;
    declare vehicleTier: VehicleTier;
    declare vehicleNumber: string;
    declare vehicleModel: string;
    declare licenseNumber: string;
    declare status: DriverStatus;
    declare rating: number;
    declare totalTrips: number;
    declare currentLocationLat: number | null;
    declare currentLocationLng: number | null;
    declare currentLocationUpdatedAt: Date | null;

    declare readonly createdAt: Date;
    declare readonly updatedAt: Date;
}

Driver.init(
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        userId: {
            type: DataTypes.UUID,
            allowNull: false,
            unique: true,
            field: 'user_id',
            references: {
                model: 'users',
                key: 'id',
            },
            onDelete: 'CASCADE',
        },
        vehicleTier: {
            type: DataTypes.ENUM(...Object.values(VehicleTier)),
            allowNull: false,
            field: 'vehicle_tier',
        },
        vehicleNumber: {
            type: DataTypes.STRING,
            allowNull: false,
            field: 'vehicle_number',
        },
        vehicleModel: {
            type: DataTypes.STRING,
            allowNull: false,
            field: 'vehicle_model',
        },
        licenseNumber: {
            type: DataTypes.STRING,
            allowNull: false,
            field: 'license_number',
        },
        status: {
            type: DataTypes.ENUM(...Object.values(DriverStatus)),
            defaultValue: DriverStatus.OFFLINE,
        },
        rating: {
            type: DataTypes.FLOAT,
            defaultValue: 5.0,
        },
        totalTrips: {
            type: DataTypes.INTEGER,
            defaultValue: 0,
            field: 'total_trips',
        },
        currentLocationLat: {
            type: DataTypes.FLOAT,
            allowNull: true,
            field: 'current_location_lat',
        },
        currentLocationLng: {
            type: DataTypes.FLOAT,
            allowNull: true,
            field: 'current_location_lng',
        },
        currentLocationUpdatedAt: {
            type: DataTypes.DATE,
            allowNull: true,
            field: 'current_location_updated_at',
        },
    },
    {
        sequelize,
        tableName: 'drivers',
        timestamps: true,
        underscored: true,
        indexes: [
            {
                fields: ['status', 'current_location_updated_at'],
            },
        ],
    }
);

// Associations
Driver.belongsTo(User, { foreignKey: 'userId', as: 'user' });
User.hasOne(Driver, { foreignKey: 'userId', as: 'driver' });

export default Driver;
