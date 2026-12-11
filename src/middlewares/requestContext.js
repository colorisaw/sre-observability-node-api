import { v4 as uuidv4 } from 'uuid';
import { logger } from '../config/logger.js';

export function requestContext(req, res, next) {
  const incomingId = req.header('x-request-id');
  const requestId =
    typeof incomingId === 'string' && incomingId.trim().length > 0
      ? incomingId.trim()
      : uuidv4();

  const startTime = process.hrtime.bigint();

  req.requestId = requestId;
  req.log = logger.child({ request_id: requestId });
  res.setHeader('X-Request-Id', requestId);

  res.on('finish', () => {
    const elapsedNs = Number(process.hrtime.bigint() - startTime);
    const durationMs = Number((elapsedNs / 1e6).toFixed(2));

    const logPayload = {
      request_id: requestId,
      http: {
        method: req.method,
        path: req.originalUrl || req.url,
        status_code: res.statusCode,
        user_agent: req.get('user-agent') || 'unknown',
      },
      duration_ms: durationMs,
    };

    if (res.statusCode >= 500) {
      req.log.error(logPayload, 'HTTTP request finished with server error');
    } else if (res.statusCode >= 400) {
      req.log.warn(logPayload, 'HTTP request finished with client error');
    } else {
      req.log.info(logPayload, 'HTTP request processed successfully');
    }
  });

  next();
}