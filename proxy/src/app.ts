import cors from 'cors';
import express, { type Express } from 'express';
import { rateLimit } from 'express-rate-limit';

import { loadConfig } from './config.ts';
import type { AppConfig } from './types.ts';

/**
 * Builds the Express application from `config`. Nothing is shared at module
 * scope, so each instance (e.g. one per test) is independent.
 */
export function createApp(config: AppConfig = loadConfig()): Express {
  const { listen } = config;
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', listen.trustProxy);
  app.use(cors({ origin: listen.corsDomain }));

  // registered before the limiter so health checks are never throttled
  app.get('/health', (_, res) => {
    res.json({ status: 'ok' });
  });

  app.use(
    rateLimit({
      windowMs: listen.rateLimiter.windowMs,
      limit: listen.rateLimiter.limit,
      standardHeaders: 'draft-8',
      legacyHeaders: false
    })
  );

  return app;
}
