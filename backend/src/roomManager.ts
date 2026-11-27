import { customAlphabet } from 'nanoid';
import {
  applyMove,
  createEmptyBoard,
  createInitialState,
  GameState,
  PlayerMark,
  Room,
  validateMove,
} from '../../shared/src';
import { redisClient } from './redisClient';
import { getPlayerMark } from './utils';

const ROOM_KEY_PREFIX = 'room:';
const SOCKET_KEY_PREFIX = 'socket:';
const ROOM_TTL_SECONDS = 1800;
const POST_GAME_TTL_SECONDS = 60;
const MAX_CODE_GENERATION_ATTEMPTS = 10;
const MAX_JOIN_RETRIES = 5;

const generateRandomCode = customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 6);

export type RoomOperationResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; code: string };

export interface RematchOutcome {
  bothRequested: boolean;
  requestedBy: PlayerMark;
  room: Room;
}

function getRoomKey(roomCode: string): string {
  return `${ROOM_KEY_PREFIX}${roomCode}`;
}

function getSocketKey(socketId: string): string {
  return `${SOCKET_KEY_PREFIX}${socketId}`;
}

function parseRoom(raw: string | null): Room | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !Array.isArray((parsed as Room).board) ||
      typeof (parsed as Room).players !== 'object' ||
      (parsed as Room).players === null
    ) {
      return null;
    }
    return parsed as Room;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[RoomManager] Failed to parse room JSON: ${message}`);
    return null;
  }
}

/**
 * Generates a unique 6-character uppercase alphanumeric room code,
 * verifying against Redis to avoid collisions (up to 10 attempts).
 */
export async function generateRoomCode(): Promise<string> {
  for (let attempt = 0; attempt < MAX_CODE_GENERATION_ATTEMPTS; attempt += 1) {
    const code = generateRandomCode();
    const exists = await redisClient.exists(getRoomKey(code));
    if (exists === 0) {
      return code;
    }
  }

  throw new Error(
    `Failed to generate unique room code after ${MAX_CODE_GENERATION_ATTEMPTS} attempts.`
  );
}

/**
 * Creates a new room in Redis with a 1800-second TTL.
 * The room creator is assigned Player 'X'.
 */
export async function createRoom(
  roomCode: string,
  creatorSocketId: string
): Promise<Room> {
  const now = Date.now();
  const room: Room = {
    roomCode,
    board: createEmptyBoard(),
    currentTurn: 'X',
    status: 'waiting',
    result: { winner: null, winningLine: null },
    players: {
      X: creatorSocketId,
      O: null,
    },
    scores: { X: 0, O: 0, draws: 0 },
    createdAt: now,
    lastActivityAt: now,
    rematchRequests: [],
  };

  const result = await redisClient.set(
    getRoomKey(roomCode),
    JSON.stringify(room),
    'EX',
    ROOM_TTL_SECONDS,
    'NX'
  );

  if (result !== 'OK') {
    throw new Error(`Room ${roomCode} already exists.`);
  }

  return room;
}

/**
 * Fetches and parses room state from Redis. Returns null if missing or expired.
 */
export async function getRoom(roomCode: string): Promise<Room | null> {
  const raw = await redisClient.get(getRoomKey(roomCode));
  return parseRoom(raw);
}

/**
 * Persists updated room JSON to Redis and refreshes the 1800-second TTL.
 */
export async function updateRoom(roomCode: string, room: Room): Promise<Room> {
  const updatedRoom: Room = {
    ...room,
    lastActivityAt: Date.now(),
  };

  await redisClient.set(
    getRoomKey(roomCode),
    JSON.stringify(updatedRoom),
    'EX',
    ROOM_TTL_SECONDS
  );

  return updatedRoom;
}

/**
 * Immediately deletes a room key from Redis.
 */
export async function deleteRoom(roomCode: string): Promise<void> {
  await redisClient.del(getRoomKey(roomCode));
}

/**
 * Atomically joins a room as Player 'O' and sets status to 'active'.
 * Uses a dedicated duplicate Redis connection with WATCH/MULTI/EXEC
 * so concurrent joins cannot corrupt capacity checks.
 */
export async function joinRoom(
  roomCode: string,
  joinerSocketId: string
): Promise<RoomOperationResult<Room>> {
  const key = getRoomKey(roomCode);
  const watcher = redisClient.duplicate();
  // Prevent unhandled error events on the temporary transaction client
  watcher.on('error', (error: Error) => {
    console.error(`[Redis:join-tx] Error: ${error.message}`);
  });

  try {
    for (let attempt = 0; attempt < MAX_JOIN_RETRIES; attempt += 1) {
      await watcher.watch(key);
      const raw = await watcher.get(key);

      if (!raw) {
        await watcher.unwatch();
        return {
          success: false,
          error: 'Room not found or has expired.',
          code: 'ROOM_NOT_FOUND',
        };
      }

      const room = parseRoom(raw);
      if (!room) {
        await watcher.unwatch();
        return {
          success: false,
          error: 'Room data is corrupted.',
          code: 'ROOM_CORRUPTED',
        };
      }

      if (room.players.X === joinerSocketId || room.players.O === joinerSocketId) {
        await watcher.unwatch();
        return {
          success: false,
          error: 'You are already in this room.',
          code: 'ALREADY_IN_ROOM',
        };
      }

      if (room.players.X !== null && room.players.O !== null) {
        await watcher.unwatch();
        return {
          success: false,
          error: 'Room is already full.',
          code: 'ROOM_FULL',
        };
      }

      if (room.status !== 'waiting' || room.players.O !== null) {
        await watcher.unwatch();
        return {
          success: false,
          error: 'Room is not available to join.',
          code: 'ROOM_UNAVAILABLE',
        };
      }

      const updatedRoom: Room = {
        ...room,
        players: {
          ...room.players,
          O: joinerSocketId,
        },
        status: 'active',
        lastActivityAt: Date.now(),
      };

      const execResult = await watcher
        .multi()
        .set(key, JSON.stringify(updatedRoom), 'EX', ROOM_TTL_SECONDS)
        .exec();

      // exec() returns null when WATCH detects a concurrent key modification
      if (execResult === null) {
        continue;
      }

      const [txError] = execResult[0] ?? [];
      if (txError) {
        throw txError;
      }

      return { success: true, data: updatedRoom };
    }

    return {
      success: false,
      error: 'Room join experienced contention. Please try again.',
      code: 'JOIN_CONFLICT',
    };
  } finally {
    await watcher.quit().catch(() => {
      watcher.disconnect();
    });
  }
}

/**
 * Validates and applies a player's move to the room using the shared game engine.
 */
export async function applyMoveToRoom(
  roomCode: string,
  socketId: string,
  index: number
): Promise<RoomOperationResult<Room>> {
  const room = await getRoom(roomCode);
  if (!room) {
    return {
      success: false,
      error: 'Room not found or has expired.',
      code: 'ROOM_NOT_FOUND',
    };
  }

  if (room.status === 'waiting') {
    return {
      success: false,
      error: 'Cannot make a move before an opponent joins.',
      code: 'GAME_NOT_STARTED',
    };
  }

  if (room.status === 'finished') {
    return {
      success: false,
      error: 'Game is already finished.',
      code: 'GAME_FINISHED',
    };
  }

  const playerMark = getPlayerMark(room.players, socketId);
  if (!playerMark) {
    return {
      success: false,
      error: 'You are not a player in this room.',
      code: 'NOT_A_PLAYER',
    };
  }

  if (room.players[room.currentTurn] !== socketId) {
    return {
      success: false,
      error: 'It is not your turn.',
      code: 'NOT_YOUR_TURN',
    };
  }

  const validation = validateMove(room.board, index, room.currentTurn);
  if (!validation.valid) {
    return {
      success: false,
      error: validation.reason,
      code: 'INVALID_MOVE',
    };
  }

  const currentState: GameState = {
    board: room.board,
    currentTurn: room.currentTurn,
    status: room.status,
    result: room.result,
    scores: room.scores,
  };

  const nextState = applyMove(currentState, index);
  if (!nextState) {
    return {
      success: false,
      error: 'Unable to apply move.',
      code: 'INVALID_MOVE',
    };
  }

  const savedRoom = await updateRoom(roomCode, {
    ...room,
    board: nextState.board,
    currentTurn: nextState.currentTurn,
    status: nextState.status,
    result: nextState.result,
    scores: nextState.scores,
  });

  return { success: true, data: savedRoom };
}

/**
 * Records a rematch request for the given player.
 * If both players have requested, resets the board while preserving scores.
 */
export async function handleRematchRequest(
  roomCode: string,
  socketId: string
): Promise<RoomOperationResult<RematchOutcome>> {
  const room = await getRoom(roomCode);
  if (!room) {
    return {
      success: false,
      error: 'Room not found or has expired.',
      code: 'ROOM_NOT_FOUND',
    };
  }

  const playerMark = getPlayerMark(room.players, socketId);
  if (!playerMark) {
    return {
      success: false,
      error: 'You are not a player in this room.',
      code: 'NOT_A_PLAYER',
    };
  }

  if (!room.players.X || !room.players.O) {
    return {
      success: false,
      error: 'Opponent is not in the room.',
      code: 'OPPONENT_NOT_PRESENT',
    };
  }

  if (room.status !== 'finished') {
    return {
      success: false,
      error: 'Rematch can only be requested after a game finishes.',
      code: 'GAME_NOT_FINISHED',
    };
  }

  const rematchRequests = room.rematchRequests.includes(socketId)
    ? [...room.rematchRequests]
    : [...room.rematchRequests, socketId];

  const bothRequested =
    rematchRequests.includes(room.players.X) &&
    rematchRequests.includes(room.players.O);

  if (bothRequested) {
    const freshState = createInitialState(room.scores);
    const resetRoom = await updateRoom(roomCode, {
      ...room,
      board: freshState.board,
      currentTurn: freshState.currentTurn,
      status: freshState.status,
      result: freshState.result,
      scores: freshState.scores,
      rematchRequests: [],
    });

    return {
      success: true,
      data: {
        bothRequested: true,
        requestedBy: playerMark,
        room: resetRoom,
      },
    };
  }

  // Preserve the post-game 60s expiry countdown while waiting for opponent confirmation
  const key = getRoomKey(roomCode);
  const currentTtl = await redisClient.ttl(key);
  const ttlToApply = currentTtl > 0 ? currentTtl : POST_GAME_TTL_SECONDS;

  const pendingRoom: Room = {
    ...room,
    rematchRequests,
    lastActivityAt: Date.now(),
  };

  await redisClient.set(key, JSON.stringify(pendingRoom), 'EX', ttlToApply);

  return {
    success: true,
    data: {
      bothRequested: false,
      requestedBy: playerMark,
      room: pendingRoom,
    },
  };
}

/**
 * Sets a 60-second Redis expiry on a finished room so it auto-deletes
 * if no rematch is started.
 */
export async function schedulePostGameCleanup(roomCode: string): Promise<void> {
  await redisClient.expire(getRoomKey(roomCode), POST_GAME_TTL_SECONDS);
}

/**
 * Persists a socket-to-room mapping in Redis with a 1800-second TTL.
 */
export async function setSocketRoom(
  socketId: string,
  roomCode: string
): Promise<void> {
  await redisClient.set(
    getSocketKey(socketId),
    roomCode,
    'EX',
    ROOM_TTL_SECONDS
  );
}

/**
 * Retrieves the room code mapped to a socket ID, or null if none exists.
 */
export async function getSocketRoom(socketId: string): Promise<string | null> {
  return redisClient.get(getSocketKey(socketId));
}

/**
 * Deletes a socket-to-room mapping from Redis.
 */
export async function deleteSocketRoom(socketId: string): Promise<void> {
  await redisClient.del(getSocketKey(socketId));
}
