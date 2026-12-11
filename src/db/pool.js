import pg from 'pg';
import { config } from '../config/env.js';
import { logger } from '../config/logger.js';

const { Pool } = pg;

export const pool = new Pool({
  host: config.db.host,
  port: config.db.port,
  database: config.db.database,
  user: config.db.user,
  password: config.db.password,
  max: config.db.poolMax,
  connectionTimeoutMillis: 3000,
  idleTimeoutMillis: 30000,
  statement_timeout: 5000,
});

pool.on('error', (err) => {
  logger.error(
    { err },
    'Unexpected idle client error on PostgreSQL pool'
  );
});

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function checkDatabaseHealth() {
  const startNs = process.hrtime.bigint();
  const client = await pool.connect();

  try {
    await client.query('SELECT 1');
    const elapsedNs = Number(process.hrtime.bigint() - startNs);
    return {
      healthy: true,
      latency_ms: Number((elapsedNs / 1e6).toFixed(2)),
    };
  } finally {
    client.release();
  }
}

export async function waitForDatabase(maxRetries = 5, baseDelayMs = 1000) {
  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      const health = await checkDatabaseHealth();
      logger.info(
        { attempt, db_latency_ms: health.latency_ms },
        'PostgreSQL connection successfully established'
      );
      return health;
    } catch (err) {
      const isLastAttempt = attempt === maxRetries;
      const delayMs = baseDelayMs * 2 ** (attempt - 1);

      if (isLastAttempt) {
        logger.error(
          { err, attempt, max_retries: maxRetries },
          'FATAL: Failed to connect to PostgreSQL after max attempts'
        );
        throw err;
      }

      logger.warn(
        { err, attempt, max_retries: maxRetries, retry_in_ms: delayMs },
        'DATABASE UNAVAILABLE: Retrying with exponential backoff'
      );
      await sleep(delayMs);
    }
  }
}