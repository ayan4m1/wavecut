import type { AppConfig } from './types.ts';

/**
 * Reads configuration from `env`, defaulting to the process environment. This
 * is a function rather than a set of module-level constants so that importing
 * the module has no side effects and tests can supply their own environment.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  if (env === process.env) {
    try {
      process.loadEnvFile();
    } catch {
      // no .env on disk - fall back to the ambient environment, which is how
      // docker compose supplies configuration via env_file
    }
  }

  return {
    log: {
      level: env.WAV_LOG_LEVEL || 'info'
    },
    listen: {
      host: env.WAV_WEB_HOST || '0.0.0.0',
      port: parseInt(env.WAV_WEB_PORT || '9050', 10),
      corsDomain: env.WAV_WEB_CORS_DOMAIN || '*',
      trustProxy: env.WAV_WEB_TRUST_PROXY?.toLowerCase() === 'true' ? 1 : false,
      rateLimiter: {
        windowMs: parseInt(env.WAV_WEB_LIMITER_WINDOW_MS || '5000', 10),
        limit: parseInt(env.WAV_WEB_LIMITER_LIMIT || '1', 10)
      }
    }
  };
}
