'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('drivers', {
            id: {
                type: Sequelize.UUID,
                defaultValue: Sequelize.UUIDV4,
                primaryKey: true,
            },
            user_id: {
                type: Sequelize.UUID,
                allowNull: false,
                unique: true,
                references: {
                    model: 'users',
                    key: 'id',
                },
                onDelete: 'CASCADE',
            },
            vehicle_tier: {
                type: Sequelize.ENUM('ECONOMY', 'PREMIUM', 'LUXURY'),
                allowNull: false,
            },
            vehicle_number: {
                type: Sequelize.STRING,
                allowNull: false,
            },
            vehicle_model: {
                type: Sequelize.STRING,
                allowNull: false,
            },
            license_number: {
                type: Sequelize.STRING,
                allowNull: false,
            },
            status: {
                type: Sequelize.ENUM('AVAILABLE', 'ON_TRIP', 'OFFLINE'),
                defaultValue: 'OFFLINE',
            },
            rating: {
                type: Sequelize.FLOAT,
                defaultValue: 5.0,
            },
            total_trips: {
                type: Sequelize.INTEGER,
                defaultValue: 0,
            },
            current_location_lat: {
                type: Sequelize.FLOAT,
                allowNull: true,
            },
            current_location_lng: {
                type: Sequelize.FLOAT,
                allowNull: true,
            },
            current_location_updated_at: {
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
        await queryInterface.addIndex('drivers', ['user_id']);
        await queryInterface.addIndex('drivers', ['status', 'current_location_updated_at']);
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.dropTable('drivers');
    }
};
