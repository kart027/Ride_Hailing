require('dotenv').config();

module.exports = {
    development: {
        url: process.env.DATABASE_URL || 'postgresql://user:password@localhost:5432/ridehailing',
        dialect: 'postgres',
        logging: console.log,
    },
    test: {
        url: process.env.TEST_DATABASE_URL || 'postgresql://user:password@localhost:5432/ridehailing_test',
        dialect: 'postgres',
        logging: false,
    },
    production: {
        url: process.env.DATABASE_URL,
        dialect: 'postgres',
        logging: false,
        pool: {
            max: 100,
            min: 0,
            acquire: 30000,
            idle: 10000,
        },
    },
};
