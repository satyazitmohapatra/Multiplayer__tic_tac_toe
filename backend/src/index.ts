import 'dotenv/config';
import http from 'http';
import express, { Request, Response } from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { ClientToServerEvents, ServerToClientEvents } from '../../shared/src';
import {
  closeRedisConnections,
  redisClient,
  redisPub,
  redisSub,
} from './redisClient';
import { registerSocketHandlers } from './socketHandlers';

const parsedPort = Number.parseInt(process.env.PORT || '3001', 10);
const PORT = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 3001;

/**
 * Parses CORS_ORIGIN into '*' or an array/string of allowed origins.
 */
function resolveCorsOrigin(): string | string[] {
  const rawOrigin = process.env.CORS_ORIGIN?.trim();
  if (!rawOrigin || rawOrigin === '*') {
    return '*';
  }

  const origins = rawOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return origins.length === 1 ? origins[0] : origins;
}

const corsOrigin = resolveCorsOrigin();

const app = express();
app.use(
  cors({
    origin: corsOrigin,
    methods: ['GET', 'POST'],
  })
);
app.use(express.json());

/**
 * Health check endpoint verifying HTTP responsiveness and Redis connectivity.
 */
app.get('/health', async (_req: Request, res: Response) => {
  try {
    if (redisClient.status !== 'ready') {
      res.status(503).json({
        status: 'degraded',
        redis: redisClient.status,
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
      });
      return;
    }

    await redisClient.ping();
    res.status(200).json({
      status: 'ok',
      redis: 'connected',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    res.status(503).json({
      status: 'error',
      redis: redisClient.status,
      error: message,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  }
});

const httpServer = http.createServer(app);

const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: corsOrigin,
    methods: ['GET', 'POST'],
  },
  pingTimeout: 20000,
  pingInterval: 25000,
});

io.adapter(createAdapter(redisPub, redisSub));
registerSocketHandlers(io);

httpServer.listen(PORT, () => {
  console.log(
    `[Server] Tic-Tac-Toe backend listening on port ${PORT} (CORS: ${
      Array.isArray(corsOrigin) ? corsOrigin.join(', ') : corsOrigin
    })`
  );
});

let isShuttingDown = false;

/**
 * Gracefully shuts down Socket.IO, HTTP server, and Redis clients on termination signals.
 */
async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  console.log(`[Server] Received ${signal}. Starting graceful shutdown...`);

  const forceExitTimer = setTimeout(() => {
    console.error('[Server] Graceful shutdown timed out. Forcing exit.');
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  try {
    await new Promise<void>((resolve) => {
      io.close(() => {
        console.log('[Server] Socket.IO and HTTP server closed.');
        resolve();
      });
    });

    await closeRedisConnections();
    console.log('[Server] Redis connections closed. Exiting cleanly.');
    process.exit(0);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[Server] Error during shutdown: ${message}`);
    process.exit(1);
  }
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
