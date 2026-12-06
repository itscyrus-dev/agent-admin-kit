import { Redis, type RedisOptions } from 'ioredis';

export function getRedisUrl(): string {
  const value = process.env.REDIS_URL?.trim();
  const url = value && URL.parse(value);
  if (!value || !url || !['redis:', 'rediss:'].includes(url.protocol)) {
    throw new Error('Set REDIS_URL to a redis:// or rediss:// URL.');
  }
  return value;
}

export function createRedisClient(
  url = getRedisUrl(),
  options: RedisOptions = {},
): Redis {
  const client = new Redis(url, {
    lazyConnect: true,
    connectTimeout: 5_000,
    maxRetriesPerRequest: 1,
    ...options,
  });
  client.on('error', (error) => console.error('[agent-admin-redis]', error.message));
  return client;
}
