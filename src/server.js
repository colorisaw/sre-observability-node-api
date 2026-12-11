import app from './app.js';
import { config } from './config/env.js';
import { logger } from './config/logger.js';
import { pool, waitForDatabase } from './db/pool.js';

let server;
let isShuttingDown = false;

async function shutdown(signal, exitCode = 0) {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  logger.warn({ signal }, 'Starting server graceful shutdown');

  const forceExitTimeout = setTimeout(() => {
    logger.error(
      { timeout_ms: 10000 },
      'Graceful shutdown timeout; forcing shutdown'
    );
    process.exit(1);
  }, 10000);
  forceExitTimeout.unref();

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((err) => {
          if (err) {
            reject(err);
            return;
          }
          resolve();
        });
      });
      logger.info('HTTP server successfully shut down (new connections rejected)');
    }

    await pool.end();
    logger.info('PostgreSQL connection pool successfully shut down');

    clearTimeout(forceExitTimeout);
    process.exit(exitCode);
  } catch (err) {
    logger.error({ err }, 'Graceful shutdown failed');
    clearTimeout(forceExitTimeout);
    process.exit(1);
  }
}

async function start() {
  try {
    await waitForDatabase(5, 1000);

    server = app.listen(config.port, () => {
      logger.info(
        {
          port: config.port,
          node_env: config.nodeEnv,
          version: config.appVersion,
        },
        'HTTP server successfully started'
      );
    });

    server.on('error', (err) => {
      logger.error({ err }, 'Fatal HTTP server error');
      shutdown('SERVER_ERROR', 1);
    });
  } catch (err) {
    logger.error({ err }, 'Critical application startup failure');
    process.exit(1);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM', 0));
process.on('SIGINT', () => shutdown('SIGINT', 0));

process.on('unhandledRejection', (reason) => {
  logger.error({ err: reason }, 'Unhandled Promise Rejection detected');
  shutdown('UNHANDLED_REJECTION', 1);
});

process.on('uncaughtException', (err) => {
logger.error({ err }, 'Uncaught Exception detected');
  shutdown('UNCAUGHT_EXCEPTION', 1);
});

start();