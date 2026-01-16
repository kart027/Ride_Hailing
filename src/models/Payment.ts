import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';
import Ride from './Ride';

export enum PaymentStatus {
    PENDING = 'PENDING',
    PROCESSING = 'PROCESSING',
    COMPLETED = 'COMPLETED',
    FAILED = 'FAILED',
    REFUNDED = 'REFUNDED',
}

interface PaymentAttributes {
    id: string;
    rideId: string;
    amount: number;
    status: PaymentStatus;
    paymentMethod: string;
    pspReference: string | null;
    pspResponse: string | null;
    idempotencyKey: string | null;
    createdAt?: Date;
    updatedAt?: Date;
}

interface PaymentCreationAttributes extends Optional<PaymentAttributes, 'id' | 'status' | 'pspReference' | 'pspResponse' | 'idempotencyKey' | 'createdAt' | 'updatedAt'> { }

export class Payment extends Model<PaymentAttributes, PaymentCreationAttributes> implements PaymentAttributes {
    declare id: string;
    declare rideId: string;
    declare amount: number;
    declare status: PaymentStatus;
    declare paymentMethod: string;
    declare pspReference: string | null;
    declare pspResponse: string | null;
    declare idempotencyKey: string | null;

    declare readonly createdAt: Date;
    declare readonly updatedAt: Date;
}

Payment.init(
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
        amount: {
            type: DataTypes.FLOAT,
            allowNull: false,
        },
        status: {
            type: DataTypes.ENUM(...Object.values(PaymentStatus)),
            defaultValue: PaymentStatus.PENDING,
        },
        paymentMethod: {
            type: DataTypes.STRING,
            allowNull: false,
            field: 'payment_method',
        },
        pspReference: {
            type: DataTypes.STRING,
            allowNull: true,
            field: 'psp_reference',
        },
        pspResponse: {
            type: DataTypes.TEXT,
            allowNull: true,
            field: 'psp_response',
        },
        idempotencyKey: {
            type: DataTypes.STRING,
            allowNull: true,
            unique: true,
            field: 'idempotency_key',
        },
    },
    {
        sequelize,
        tableName: 'payments',
        timestamps: true,
        underscored: true,
        indexes: [
            {
                fields: ['status'],
            },
        ],
    }
);

// Associations
Payment.belongsTo(Ride, { foreignKey: 'rideId', as: 'ride' });

export default Payment;
