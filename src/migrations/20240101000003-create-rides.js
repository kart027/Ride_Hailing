'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('rides', {
            id: {
                type: Sequelize.UUID,
                defaultValue: Sequelize.UUIDV4,
                primaryKey: true,
            },
            rider_id: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: 'users',
                    key: 'id',
                },
            },
            driver_id: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: 'drivers',
                    key: 'id',
                },
            },
            pickup_lat: {
                type: Sequelize.FLOAT,
                allowNull: false,
            },
            pickup_lng: {
                type: Sequelize.FLOAT,
                allowNull: false,
            },
            pickup_address: {
                type: Sequelize.STRING,
                allowNull: false,
            },
            destination_lat: {
                type: Sequelize.FLOAT,
                allowNull: false,
            },
            destination_lng: {
                type: Sequelize.FLOAT,
                allowNull: false,
            },
            destination_address: {
                type: Sequelize.STRING,
                allowNull: false,
            },
            tier: {
                type: Sequelize.ENUM('ECONOMY', 'PREMIUM', 'LUXURY'),
                allowNull: false,
            },
            status: {
                type: Sequelize.ENUM('PENDING', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'TIMEOUT'),
                defaultValue: 'PENDING',
            },
            estimated_fare: {
                type: Sequelize.FLOAT,
                allowNull: true,
            },
            surge_multiplier: {
                type: Sequelize.FLOAT,
                defaultValue: 1.0,
            },
            assigned_at: {
                type: Sequelize.DATE,
                allowNull: true,
            },
            created_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            },
            updated_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            },
        });

        // Add indexes
        await queryInterface.addIndex('rides', ['status', 'created_at']);
        await queryInterface.addIndex('rides', ['rider_id']);
        await queryInterface.addIndex('rides', ['driver_id']);
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.dropTable('rides');
    }
};
