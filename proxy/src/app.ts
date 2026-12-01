import cors from 'cors';
import ipaddr from 'ipaddr.js';
import { Readable } from 'node:stream';
import { lookup } from 'node:dns/promises';
import { rateLimit } from 'express-rate-limit';
import express, { type Express } from 'express';

import { loadConfig } from './config.ts';
import type { AppConfig } from './types.ts';

const MAX_BYTES = 300 * 1024 * 1024; // 300MB
const ALLOWED_TYPES =
  /^(audio\/|image\/|application\/(rss\+)?xml|text\/xml|application\/octet-stream)/;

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

  async function assertPublicUrl(raw: string) {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol)) {
      throw new Error('Only http(s) URLs');
    }

    const { address } = await lookup(url.hostname);
    if (ipaddr.process(address).range() !== 'unicast') {
      throw new Error('Private address');
    }

    return url;
  }

  app.get('/api/proxy', rateLimit(listen.rateLimiter), async (req, res) => {
    const abort = new AbortController();

    req.on('close', () => abort.abort()); // stop downloading if the browser goes away

    try {
      const timer = setTimeout(() => abort.abort(), 15_000); // time limit for headers only
      let url = await assertPublicUrl(String(req.query.url));
      let upstream;

      for (let hop = 0; hop < 5; hop++) {
        upstream = await fetch(url, {
          redirect: 'manual',
          signal: abort.signal
        });

        const next = upstream.headers.get('location');

        if (upstream.status < 300 || upstream.status >= 400 || !next) {
          break;
        }

        url = await assertPublicUrl(new URL(next, url).href); // re-check each redirect
      }
      clearTimeout(timer);

      if (!upstream) {
        return;
      }

      const type = upstream.headers.get('content-type') ?? '';
      const length = Number(upstream.headers.get('content-length') ?? 0);
      if (!upstream.ok || !upstream.body) {
        return res.status(502).send('Upstream error');
      }
      if (!ALLOWED_TYPES.test(type)) {
        return res.status(415).send('Unsupported content type');
      }
      if (length > MAX_BYTES) {
        return res.status(413).send('File too large');
      }

      res.set('content-type', type);
      // fetch() transparently decompresses, so an encoded upstream's length doesn't match the body we send
      const encoding = upstream.headers.get('content-encoding');
      if (length && (!encoding || encoding === 'identity')) {
        res.set('content-length', String(length));
      }
      Readable.fromWeb(upstream.body)
        .on('error', () => res.destroy())
        .pipe(res);
    } catch (e) {
      if (!res.headersSent) {
        res.status(400).send(e instanceof Error ? e.message : 'Bad request');
      }
    }
  });

  return app;
}
