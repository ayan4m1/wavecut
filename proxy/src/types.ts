export type ListenConfig = {
  host: string;
  port: number;
  corsDomain: string;
  trustProxy: boolean | number;
  rateLimiter: RateLimitConfig;
};

export type RateLimitConfig = {
  windowMs: number;
  limit: number;
};

export type LogConfig = {
  level: string;
};

export type AppConfig = {
  log: LogConfig;
  listen: ListenConfig;
};
