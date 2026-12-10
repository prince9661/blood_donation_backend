import PgBoss from 'pg-boss';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

let bossInstance = null;

export async function getBoss() {
  if (!env.PGBOSS_ENABLED) {
    return null;
  }
  if (bossInstance) {
    return bossInstance;
  }

  bossInstance = new PgBoss({
    connectionString: env.DATABASE_URL,
    schema: env.PGBOSS_SCHEMA,
  });

  bossInstance.on('error', (err) => {
    logger.error({ err }, 'pg-boss error');
  });

  await bossInstance.start();
  logger.info({ schema: env.PGBOSS_SCHEMA }, 'pg-boss started');
  return bossInstance;
}

export async function stopBoss() {
  if (bossInstance) {
    await bossInstance.stop({ graceful: true, timeout: 5000 });
    bossInstance = null;
    logger.info('pg-boss stopped cleanly');
  }
}

