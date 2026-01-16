import { Sequelize } from 'sequelize';
import { config } from './config';

const sequelize = new Sequelize(config.database.url, {
    dialect: 'postgres',
    logging: false, // Disabled SQL query logging
    pool: {
        max: 100,
        min: 0,
        acquire: 30000,
        idle: 10000,
    },
});

export const testConnection = async () => {
    try {
        await sequelize.authenticate();
        console.log('✅ Database connected successfully');
    } catch (error) {
        console.error('Unable to connect to database:', error);
        throw error;
    }
};

export default sequelize;
