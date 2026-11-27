import Redis, { RedisOptions } from 'ioredis';

const REDIS_HOST = process.env.REDIS_HOST || 'redis';
const parsedPort = Number.parseInt(process.env.REDIS_PORT || '6379', 10);
const REDIS_PORT = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 6379;
const REDIS_PASSWORD = process.env.REDIS_PASSWORD || undefined;

const MAX_RECONNECT_DELAY_MS = 5000;
const RECONNECT_STEP_MS = 200;

/**
 * Builds a configured ioredis instance with reconnect backoff and lifecycle logging.
 */
function createRedisClient(
  clientName: string,
  overrides: Partial<RedisOptions> = {}
): Redis {
  const options: RedisOptions = {
    host: REDIS_HOST,
    port: REDIS_PORT,
    password: REDIS_PASSWORD,
    enableReadyCheck: true,
    retryStrategy(times: number): number {
      const delay = Math.min(times * RECONNECT_STEP_MS, MAX_RECONNECT_DELAY_MS);
      console.warn(
        `[Redis:${clientName}] Connection lost. Retrying in ${delay}ms (attempt ${times})`
      );
      return delay;
    },
    ...overrides,
  };

  const client = new Redis(options);

  client.on('connect', () => {
    console.log(`[Redis:${clientName}] Connected to ${REDIS_HOST}:${REDIS_PORT}`);
  });

  client.on('ready', () => {
    console.log(`[Redis:${clientName}] Ready`);
  });

  client.on('reconnecting', (delay: number) => {
    console.info(`[Redis:${clientName}] Reconnecting in ${delay}ms`);
  });

  client.on('close', () => {
    console.info(`[Redis:${clientName}] Connection closed`);
  });

  client.on('error', (error: Error) => {
    console.error(`[Redis:${clientName}] Error: ${error.message}`);
  });

  return client;
}

/**
 * Primary ioredis client for room state and socket-to-room operations.
 */
export const redisClient: Redis = createRedisClient('main', {
  maxRetriesPerRequest: 3,
});

/**
 * Dedicated ioredis publisher client for the Socket.IO Redis adapter.
 */
export const redisPub: Redis = createRedisClient('pub', {
  maxRetriesPerRequest: null,
});

/**
 * Dedicated ioredis subscriber client for the Socket.IO Redis adapter.
 */
export const redisSub: Redis = createRedisClient('sub', {
  maxRetriesPerRequest: null,
});

/**
 * Safely closes a single ioredis connection during graceful shutdown.
 */
async function closeClient(client: Redis, name: string): Promise<void> {
  if (client.status === 'end') {
    return;
  }

  try {
    if (client.status === 'wait') {
      client.disconnect();
      return;
    }
    await client.quit();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[Redis:${name}] Forced disconnect after quit error: ${message}`);
    client.disconnect();
  }
}

/**
 * Gracefully shuts down all shared Redis connections.
 */
export async function closeRedisConnections(): Promise<void> {
  await Promise.all([
    closeClient(redisClient, 'main'),
    closeClient(redisPub, 'pub'),
    closeClient(redisSub, 'sub'),
  ]);
}
