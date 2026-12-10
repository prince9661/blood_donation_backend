import { createApp } from './app.js';
import { closeDb } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { stopBoss } from './jobs/boss.js';
import { registerEscalationWorker } from './services/escalation.service.js';

const app = createApp();

let server;

async function start() {
  try {
    await registerEscalationWorker();

    server = app.listen(env.PORT, () => {
      logger.info(
        {
          port: env.PORT,
          env: env.NODE_ENV,
          apiPrefix: env.API_PREFIX,
          docs: `http://localhost:${env.PORT}/api/docs`,
        },
        `${env.APP_NAME} listening on port ${env.PORT}`
      );
    });
  } catch (err) {
    logger.fatal({ err }, 'Failed to start server');
    process.exit(1);
  }
}

async function shutdown(signal) {
  logger.info({ signal }, 'Shutdown signal received');
  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    }
    await stopBoss();
    await closeDb();
    logger.info('Graceful shutdown complete');
    process.exit(0);
  } catch (err) {
    logger.error({ err }, 'Error during shutdown');
    process.exit(1);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();
