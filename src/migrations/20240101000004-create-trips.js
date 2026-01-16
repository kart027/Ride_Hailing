'use strict';

module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('trips', {
            id: {
                type: Sequelize.UUID,
                defaultValue: Sequelize.UUIDV4,
                primaryKey: true,
            },
            ride_id: {
                type: Sequelize.UUID,
                allowNull: false,
                unique: true,
                references: {
                    model: 'rides',
                    key: 'id',
                },
            },
            driver_id: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: 'drivers',
                    key: 'id',
                },
            },
            started_at: {
                type: Sequelize.DATE,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            },
            ended_at: {
                type: Sequelize.DATE,
                allowNull: true,
            },
            distance_km: {
                type: Sequelize.FLOAT,
                allowNull: true,
            },
            duration_minutes: {
                type: Sequelize.INTEGER,
                allowNull: true,
            },
            base_fare: {
                type: Sequelize.FLOAT,
                allowNull: true,
            },
            distance_fare: {
                type: Sequelize.FLOAT,
                allowNull: true,
            },
            time_fare: {
                type: Sequelize.FLOAT,
                allowNull: true,
            },
            surge_fare: {
                type: Sequelize.FLOAT,
                allowNull: true,
            },
            total_fare: {
                type: Sequelize.FLOAT,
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
        await queryInterface.addIndex('trips', ['ride_id']);
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.dropTable('trips');
    }
};
