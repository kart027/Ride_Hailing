import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';
import User from './User';
import Driver, { VehicleTier } from './Driver';

export enum RideStatus {
    PENDING = 'PENDING',
    ASSIGNED = 'ASSIGNED',
    IN_PROGRESS = 'IN_PROGRESS',
    COMPLETED = 'COMPLETED',
    CANCELLED = 'CANCELLED',
    TIMEOUT = 'TIMEOUT',
}

interface RideAttributes {
    id: string;
    riderId: string;
    driverId: string | null;
    pickupLat: number;
    pickupLng: number;
    pickupAddress: string;
    destinationLat: number;
    destinationLng: number;
    destinationAddress: string;
    tier: VehicleTier;
    status: RideStatus;
    estimatedFare: number | null;
    surgeMultiplier: number;
    assignedAt: Date | null;
    createdAt?: Date;
    updatedAt?: Date;
}

interface RideCreationAttributes extends Optional<RideAttributes, 'id' | 'driverId' | 'status' | 'estimatedFare' | 'surgeMultiplier' | 'assignedAt' | 'createdAt' | 'updatedAt'> { }

export class Ride extends Model<RideAttributes, RideCreationAttributes> implements RideAttributes {
    declare id: string;
    declare riderId: string;
    declare driverId: string | null;
    declare pickupLat: number;
    declare pickupLng: number;
    declare pickupAddress: string;
    declare destinationLat: number;
    declare destinationLng: number;
    declare destinationAddress: string;
    declare tier: VehicleTier;
    declare status: RideStatus;
    declare estimatedFare: number | null;
    declare surgeMultiplier: number;
    declare assignedAt: Date | null;

    declare readonly createdAt: Date;
    declare readonly updatedAt: Date;
}

Ride.init(
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        riderId: {
            type: DataTypes.UUID,
            allowNull: false,
            field: 'rider_id',
            references: {
                model: 'users',
                key: 'id',
            },
        },
        driverId: {
            type: DataTypes.UUID,
            allowNull: true,
            field: 'driver_id',
            references: {
                model: 'drivers',
                key: 'id',
            },
        },
        pickupLat: {
            type: DataTypes.FLOAT,
            allowNull: false,
            field: 'pickup_lat',
        },
        pickupLng: {
            type: DataTypes.FLOAT,
            allowNull: false,
            field: 'pickup_lng',
        },
        pickupAddress: {
            type: DataTypes.STRING,
            allowNull: false,
            field: 'pickup_address',
        },
        destinationLat: {
            type: DataTypes.FLOAT,
            allowNull: false,
            field: 'destination_lat',
        },
        destinationLng: {
            type: DataTypes.FLOAT,
            allowNull: false,
            field: 'destination_lng',
        },
        destinationAddress: {
            type: DataTypes.STRING,
            allowNull: false,
            field: 'destination_address',
        },
        tier: {
            type: DataTypes.ENUM(...Object.values(VehicleTier)),
            allowNull: false,
        },
        status: {
            type: DataTypes.ENUM(...Object.values(RideStatus)),
            defaultValue: RideStatus.PENDING,
        },
        estimatedFare: {
            type: DataTypes.FLOAT,
            allowNull: true,
            field: 'estimated_fare',
        },
        surgeMultiplier: {
            type: DataTypes.FLOAT,
            defaultValue: 1.0,
            field: 'surge_multiplier',
        },
        assignedAt: {
            type: DataTypes.DATE,
            allowNull: true,
            field: 'assigned_at',
        },
    },
    {
        sequelize,
        tableName: 'rides',
        timestamps: true,
        underscored: true,
        indexes: [
            {
                fields: ['status', 'created_at'],
            },
            {
                fields: ['rider_id'],
            },
            {
                fields: ['driver_id'],
            },
        ],
    }
);

// Associations
Ride.belongsTo(User, { foreignKey: 'riderId', as: 'rider' });
Ride.belongsTo(Driver, { foreignKey: 'driverId', as: 'driver' });

export default Ride;
