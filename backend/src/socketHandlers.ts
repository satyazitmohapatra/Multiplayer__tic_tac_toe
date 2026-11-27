import { Server, Socket } from 'socket.io';
import {
  ClientToServerEvents,
  CreateRoomPayload,
  ErrorPayload,
  JoinRoomPayload,
  LeaveRoomPayload,
  MakeMovePayload,
  RematchRequestPayload,
  RoomCreatedPayload,
  RoomJoinedPayload,
  ServerToClientEvents,
} from '../../shared/src';
import {
  applyMoveToRoom,
  createRoom,
  deleteRoom,
  deleteSocketRoom,
  generateRoomCode,
  getRoom,
  getSocketRoom,
  handleRematchRequest,
  joinRoom,
  schedulePostGameCleanup,
  setSocketRoom,
} from './roomManager';
import { getPlayerMark, isValidRoomCode, sanitizeRoomCode } from './utils';

export type TypedServer = Server<ClientToServerEvents, ServerToClientEvents>;
export type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

/**
 * Safely invokes an optional Socket.IO acknowledgement callback.
 */
function invokeAck<T>(
  callback: ((response: T) => void) | undefined,
  response: T
): void {
  if (typeof callback === 'function') {
    callback(response);
  }
}

/**
 * Emits a standardized error event to a single socket.
 */
function emitSocketError(
  socket: TypedSocket,
  message: string,
  code?: string
): void {
  const payload: ErrorPayload = code ? { message, code } : { message };
  socket.emit('error', payload);
}

/**
 * Handles cleaning up a player's active room membership on leave or disconnect.
 */
async function cleanupPlayerRoom(
  socket: TypedSocket,
  targetRoomCode: string | null,
  notifyMessage: string
): Promise<void> {
  const mappedRoomCode = await getSocketRoom(socket.id);
  const roomCode = targetRoomCode ?? mappedRoomCode;

  if (!roomCode) {
    await deleteSocketRoom(socket.id);
    return;
  }

  const room = await getRoom(roomCode);
  if (room) {
    const playerMark = getPlayerMark(room.players, socket.id);
    if (playerMark) {
      socket.to(roomCode).emit('opponent_left', { message: notifyMessage });
      await deleteRoom(roomCode);

      // Clean up the opponent's socket mapping as well since the room was removed
      const opponentSocketId =
        playerMark === 'X' ? room.players.O : room.players.X;
      if (opponentSocketId) {
        await deleteSocketRoom(opponentSocketId);
      }
    }
  }

  if (mappedRoomCode === roomCode || !targetRoomCode) {
    await deleteSocketRoom(socket.id);
  }

  await socket.leave(roomCode);
}

/**
 * Registers all Socket.IO multiplayer game event handlers on the server.
 */
export function registerSocketHandlers(io: TypedServer): void {
  io.on('connection', (socket: TypedSocket) => {
    console.log(`[Socket] Client connected: ${socket.id}`);

    socket.on(
      'create_room',
      async (
        payload: CreateRoomPayload,
        callback: (response: RoomCreatedPayload | ErrorPayload) => void
      ) => {
        const ackCallback =
          typeof callback === 'function'
            ? callback
            : typeof payload === 'function'
              ? (payload as unknown as (
                  response: RoomCreatedPayload | ErrorPayload
                ) => void)
              : undefined;

        try {
          // Ensure the socket leaves any stale previous room before creating a new one
          const existingRoomCode = await getSocketRoom(socket.id);
          if (existingRoomCode) {
            await cleanupPlayerRoom(
              socket,
              existingRoomCode,
              'Your opponent has left the room.'
            );
          }

          const roomCode = await generateRoomCode();
          await createRoom(roomCode, socket.id);
          await setSocketRoom(socket.id, roomCode);
          await socket.join(roomCode);

          console.log(`[Room:${roomCode}] Created by ${socket.id} (X)`);
          invokeAck(ackCallback, { roomCode, mark: 'X' });
        } catch (error) {
          const message =
            error instanceof Error ? error.message : 'Failed to create room.';
          console.error(`[Socket:${socket.id}] create_room error: ${message}`);
          invokeAck(ackCallback, {
            message: 'Unable to create room. Please try again.',
            code: 'CREATE_ROOM_FAILED',
          });
        }
      }
    );

    socket.on(
      'join_room',
      async (
        payload: JoinRoomPayload,
        callback: (response: RoomJoinedPayload | ErrorPayload) => void
      ) => {
        try {
          if (!payload || typeof payload.roomCode !== 'string') {
            invokeAck(callback, {
              message: 'Room code is required.',
              code: 'INVALID_ROOM_CODE',
            });
            return;
          }

          const roomCode = sanitizeRoomCode(payload.roomCode);
          if (!isValidRoomCode(roomCode)) {
            invokeAck(callback, {
              message: 'Invalid room code. Must be 6 alphanumeric characters.',
              code: 'INVALID_ROOM_CODE',
            });
            return;
          }

          const existingRoomCode = await getSocketRoom(socket.id);
          if (existingRoomCode && existingRoomCode !== roomCode) {
            await cleanupPlayerRoom(
              socket,
              existingRoomCode,
              'Your opponent has left the room.'
            );
          }

          const joinResult = await joinRoom(roomCode, socket.id);
          if (!joinResult.success) {
            invokeAck(callback, {
              message: joinResult.error,
              code: joinResult.code,
            });
            return;
          }

          await setSocketRoom(socket.id, roomCode);
          await socket.join(roomCode);

          console.log(`[Room:${roomCode}] Joined by ${socket.id} (O)`);
          invokeAck(callback, { roomCode, mark: 'O' });

          const room = joinResult.data;
          io.to(roomCode).emit('game_start', {
            roomCode: room.roomCode,
            board: room.board,
            currentTurn: room.currentTurn,
            players: room.players,
            scores: room.scores,
          });
        } catch (error) {
          const message =
            error instanceof Error ? error.message : 'Failed to join room.';
          console.error(`[Socket:${socket.id}] join_room error: ${message}`);
          invokeAck(callback, {
            message: 'Unable to join room. Please try again.',
            code: 'JOIN_ROOM_FAILED',
          });
        }
      }
    );

    socket.on('make_move', async (payload: MakeMovePayload) => {
      try {
        if (
          !payload ||
          typeof payload.roomCode !== 'string' ||
          typeof payload.index !== 'number'
        ) {
          emitSocketError(socket, 'Invalid move payload.', 'INVALID_PAYLOAD');
          return;
        }

        const roomCode = sanitizeRoomCode(payload.roomCode);
        if (!isValidRoomCode(roomCode)) {
          emitSocketError(socket, 'Invalid room code.', 'INVALID_ROOM_CODE');
          return;
        }

        const moveResult = await applyMoveToRoom(
          roomCode,
          socket.id,
          payload.index
        );
        if (!moveResult.success) {
          emitSocketError(socket, moveResult.error, moveResult.code);
          return;
        }

        const updatedRoom = moveResult.data;
        io.to(roomCode).emit('game_state_update', {
          board: updatedRoom.board,
          currentTurn: updatedRoom.currentTurn,
          status: updatedRoom.status,
          result: updatedRoom.result,
          scores: updatedRoom.scores,
        });

        if (updatedRoom.status === 'finished') {
          await schedulePostGameCleanup(roomCode);
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Failed to process move.';
        console.error(`[Socket:${socket.id}] make_move error: ${message}`);
        emitSocketError(
          socket,
          'An unexpected error occurred while processing your move.',
          'MOVE_FAILED'
        );
      }
    });

    socket.on('request_rematch', async (payload: RematchRequestPayload) => {
      try {
        if (!payload || typeof payload.roomCode !== 'string') {
          emitSocketError(socket, 'Room code is required.', 'INVALID_PAYLOAD');
          return;
        }

        const roomCode = sanitizeRoomCode(payload.roomCode);
        if (!isValidRoomCode(roomCode)) {
          emitSocketError(socket, 'Invalid room code.', 'INVALID_ROOM_CODE');
          return;
        }

        const rematchResult = await handleRematchRequest(roomCode, socket.id);
        if (!rematchResult.success) {
          emitSocketError(socket, rematchResult.error, rematchResult.code);
          return;
        }

        const { bothRequested, requestedBy, room } = rematchResult.data;

        if (!bothRequested) {
          socket.to(roomCode).emit('rematch_requested', { requestedBy });
          return;
        }

        // Refresh socket mappings for both players as the new game starts
        if (room.players.X) {
          await setSocketRoom(room.players.X, roomCode);
        }
        if (room.players.O) {
          await setSocketRoom(room.players.O, roomCode);
        }

        io.to(roomCode).emit('rematch_started', {
          board: room.board,
          currentTurn: room.currentTurn,
          scores: room.scores,
        });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to handle rematch request.';
        console.error(
          `[Socket:${socket.id}] request_rematch error: ${message}`
        );
        emitSocketError(
          socket,
          'Unable to process rematch request.',
          'REMATCH_FAILED'
        );
      }
    });

    socket.on('leave_room', async (payload: LeaveRoomPayload) => {
      try {
        const rawCode =
          payload && typeof payload.roomCode === 'string'
            ? sanitizeRoomCode(payload.roomCode)
            : '';
        const targetRoomCode = isValidRoomCode(rawCode) ? rawCode : null;

        await cleanupPlayerRoom(
          socket,
          targetRoomCode,
          'Your opponent has left the room.'
        );
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Failed to leave room.';
        console.error(`[Socket:${socket.id}] leave_room error: ${message}`);
      }
    });

    socket.on('disconnect', async (reason: string) => {
      try {
        console.log(`[Socket] Client disconnected: ${socket.id} (${reason})`);
        await cleanupPlayerRoom(
          socket,
          null,
          'Your opponent disconnected.'
        );
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to clean up on disconnect.';
        console.error(`[Socket:${socket.id}] disconnect error: ${message}`);
      }
    });
  });
}
