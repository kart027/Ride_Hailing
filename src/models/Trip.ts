import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';
import Ride from './Ride';
import Driver from './Driver';

interface TripAttributes {
    id: string;
    rideId: string;
    driverId: string;
    startedAt: Date;
    endedAt: Date | null;
    distanceKm: number | null;
    durationMinutes: number | null;
    baseFare: number | null;
    distanceFare: number | null;
    timeFare: number | null;
    surgeFare: number | null;
    totalFare: number | null;
    createdAt?: Date;
    updatedAt?: Date;
}

interface TripCreationAttributes extends Optional<TripAttributes, 'id' | 'startedAt' | 'endedAt' | 'distanceKm' | 'durationMinutes' | 'baseFare' | 'distanceFare' | 'timeFare' | 'surgeFare' | 'totalFare' | 'createdAt' | 'updatedAt'> { }

export class Trip extends Model<TripAttributes, TripCreationAttributes> implements TripAttributes {
    declare id: string;
    declare rideId: string;
    declare driverId: string;
    declare startedAt: Date;
    declare endedAt: Date | null;
    declare distanceKm: number | null;
    declare durationMinutes: number | null;
    declare baseFare: number | null;
    declare distanceFare: number | null;
    declare timeFare: number | null;
    declare surgeFare: number | null;
    declare totalFare: number | null;

    declare readonly createdAt: Date;
    declare readonly updatedAt: Date;
}

Trip.init(
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },
        rideId: {
            type: DataTypes.UUID,
            allowNull: false,
            unique: true,
            field: 'ride_id',
            references: {
                model: 'rides',
                key: 'id',
            },
        },
        driverId: {
            type: DataTypes.UUID,
            allowNull: false,
            field: 'driver_id',
            references: {
                model: 'drivers',
                key: 'id',
            },
        },
        startedAt: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW,
            field: 'started_at',
        },
        endedAt: {
            type: DataTypes.DATE,
            allowNull: true,
            field: 'ended_at',
        },
        distanceKm: {
            type: DataTypes.FLOAT,
            allowNull: true,
            field: 'distance_km',
        },
        durationMinutes: {
            type: DataTypes.INTEGER,
            allowNull: true,
            field: 'duration_minutes',
        },
        baseFare: {
            type: DataTypes.FLOAT,
            allowNull: true,
            field: 'base_fare',
        },
        distanceFare: {
            type: DataTypes.FLOAT,
            allowNull: true,
            field: 'distance_fare',
        },
        timeFare: {
            type: DataTypes.FLOAT,
            allowNull: true,
            field: 'time_fare',
        },
        surgeFare: {
            type: DataTypes.FLOAT,
            allowNull: true,
            field: 'surge_fare',
        },
        totalFare: {
            type: DataTypes.FLOAT,
            allowNull: true,
            field: 'total_fare',
        },
    },
    {
        sequelize,
        tableName: 'trips',
        timestamps: true,
        underscored: true,
        indexes: [
            {
                fields: ['ride_id'],
            },
        ],
    }
);

// Associations
Trip.belongsTo(Ride, { foreignKey: 'rideId', as: 'ride' });
Trip.belongsTo(Driver, { foreignKey: 'driverId', as: 'driver' });

export default Trip;
