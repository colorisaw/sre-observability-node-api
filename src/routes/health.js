import { Router } from 'express';
import { checkDatabaseHealth } from '../db/pool.js';

const router = Router();

router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'UP',
    timestamp: new Date().toISOString(),
    request_id: req.requestId,
  });
});

router.get('/ready', async (req, res, next) => {
  try {
    const dbHealth = await checkDatabaseHealth();
    res.status(200).json({
      status: 'READY',
      checks: {
        database: {
          status: 'UP',
          latency_ms: dbHealth.latency_ms,
        },
      },
      timestamp: new Date().toISOString(),
      request_id: req.requestId,
    });
  } catch (err) {
    req.log.warn(
      { err, check: 'readiness.database' },
      'Readiness check failed: database unavailable'
    );
    res.status(503).json({
      status: 'NOT_READY',
      checks: {
        database: {
          status: 'DOWN',
          error: err.code || err.message,
        },
      },
      timestamp: new Date().toISOString(),
      request_id: req.requestId,
    });
  }
});

export default router;