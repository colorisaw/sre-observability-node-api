import pino from 'pino';
import { config } from './env.js';

export const logger = pino({
  level: config.logLevel,
  base: {
    service: 'sre-observability-node-api',
    env: config.nodeEnv,
    version: config.appVersion,
  },
  timestamp: () => `,"timestamp":"${new Date().toISOString()}"`,
  formatters: {
    level(label) {
      return { level: label };
    },
  },
  redact: {
    paths: [
      'req.headers.authorization',
      'authorization',
      'password',
      '*.password',
      '*.token',
      'credit_card',
      '*.credit_card',
    ],
    censor: '[REDACTED]',
  },
});