import { env } from './src/config/env.js';

const baseConfig = {
  client: 'pg',
  migrations: {
    directory: './src/migrations',
    tableName: 'knex_migrations',
  },
  seeds: {
    directory: './src/seeds',
  },
  pool: {
    min: 2,
    max: 10,
  },
};

export default {
  development: {
    ...baseConfig,
    connection: env.DEV_DATABASE_URL,
  },
  test: {
    ...baseConfig,
    connection: env.TEST_DATABASE_URL,
  },
  production: {
    ...baseConfig,
    connection: env.DEV_DATABASE_URL,
  },
};

