import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createEmptyBoard,
  validateMove,
  type ErrorPayload,
  type GameStartPayload,
  type GameState,
  type GameStateUpdatePayload,
  type OpponentLeftPayload,
  type PlayerMark,
  type RematchRequestedPayload,
  type RematchStartedPayload,
  type RoomCreatedPayload,
  type RoomJoinedPayload,
} from '@tictactoe/shared';
import type { GameSocket } from './useSocket';

export interface UseOnlineGameCallbacks {
  onGameStart?: (payload: GameStartPayload) => void;
  onOpponentLeft?: (payload: OpponentLeftPayload) => void;
  onRematchStarted?: (payload: RematchStartedPayload) => void;
  onRematchRequested?: (payload: RematchRequestedPayload) => void;
  onError?: (error: ErrorPayload) => void;
}

export interface UseOnlineGameReturn {
  roomCode: string | null;
  myMark: PlayerMark | null;
  gameState: GameState | null;
  opponentConnected: boolean;
  rematchPending: boolean;
  opponentRequestedRematch: boolean;
  createRoom: () => Promise<string>;
  joinRoom: (code: string) => Promise<RoomJoinedPayload>;
  makeMove: (index: number) => void;
  requestRematch: () => void;
  leaveRoom: () => void;
}

const REQUEST_TIMEOUT_MS = 8000;

function waitForSocketConnection(socket: GameSocket): Promise<void> {
  if (socket.connected) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error('Connection timed out. Please check if the server is running.'));
    }, REQUEST_TIMEOUT_MS);

    const onConnect = () => {
      cleanup();
      resolve();
    };

    const onConnectError = (err: Error) => {
      cleanup();
      reject(new Error(err.message || 'Unable to connect to game server.'));
    };

    const cleanup = () => {
      window.clearTimeout(timer);
      socket.off('connect', onConnect);
      socket.off('connect_error', onConnectError);
    };

    socket.on('connect', onConnect);
    socket.on('connect_error', onConnectError);
    socket.connect();
  });
}

function isErrorPayload(
  payload: RoomCreatedPayload | RoomJoinedPayload | ErrorPayload
): payload is ErrorPayload {
  return 'message' in payload && !('roomCode' in payload);
}

/**
 * Custom hook encapsulating online multiplayer Socket.IO room lifecycle and game state.
 */
export function useOnlineGame(
  socket: GameSocket | null,
  callbacks: UseOnlineGameCallbacks = {}
): UseOnlineGameReturn {
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [myMark, setMyMark] = useState<PlayerMark | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [opponentConnected, setOpponentConnected] = useState(false);
  const [rematchPending, setRematchPending] = useState(false);
  const [opponentRequestedRematch, setOpponentRequestedRematch] = useState(false);

  // Keep refs fresh so socket event listeners never read stale state or callbacks.
  const callbacksRef = useRef<UseOnlineGameCallbacks>(callbacks);
  callbacksRef.current = callbacks;

  const myMarkRef = useRef<PlayerMark | null>(myMark);
  myMarkRef.current = myMark;

  const roomCodeRef = useRef<string | null>(roomCode);
  roomCodeRef.current = roomCode;

  useEffect(() => {
    if (!socket) {
      return;
    }

    const handleGameStart = (payload: GameStartPayload) => {
      setRoomCode(payload.roomCode);
      roomCodeRef.current = payload.roomCode;

      if (socket.id) {
        if (payload.players.X === socket.id) {
          setMyMark('X');
          myMarkRef.current = 'X';
        } else if (payload.players.O === socket.id) {
          setMyMark('O');
          myMarkRef.current = 'O';
        }
      }

      setGameState({
        board: payload.board,
        currentTurn: payload.currentTurn,
        status: 'active',
        result: { winner: null, winningLine: null },
        scores: payload.scores,
      });
      setOpponentConnected(true);
      setRematchPending(false);
      setOpponentRequestedRematch(false);

      callbacksRef.current.onGameStart?.(payload);
    };

    const handleGameStateUpdate = (payload: GameStateUpdatePayload) => {
      setGameState({
        board: payload.board,
        currentTurn: payload.currentTurn,
        status: payload.status,
        result: payload.result,
        scores: payload.scores,
      });

      if (payload.status === 'active') {
        setRematchPending(false);
        setOpponentRequestedRematch(false);
      }
    };

    const handleOpponentLeft = (payload: OpponentLeftPayload) => {
      setOpponentConnected(false);
      setRematchPending(false);
      setOpponentRequestedRematch(false);
      callbacksRef.current.onOpponentLeft?.(payload);
    };

    const handleRematchStarted = (payload: RematchStartedPayload) => {
      setGameState({
        board: payload.board,
        currentTurn: payload.currentTurn,
        status: 'active',
        result: { winner: null, winningLine: null },
        scores: payload.scores,
      });
      setRematchPending(false);
      setOpponentRequestedRematch(false);
      callbacksRef.current.onRematchStarted?.(payload);
    };

    const handleRematchRequested = (payload: RematchRequestedPayload) => {
      if (payload.requestedBy !== myMarkRef.current) {
        setOpponentRequestedRematch(true);
        callbacksRef.current.onRematchRequested?.(payload);
      }
    };

    const handleError = (payload: ErrorPayload) => {
      callbacksRef.current.onError?.(payload);
    };

    socket.on('game_start', handleGameStart);
    socket.on('game_state_update', handleGameStateUpdate);
    socket.on('opponent_left', handleOpponentLeft);
    socket.on('rematch_started', handleRematchStarted);
    socket.on('rematch_requested', handleRematchRequested);
    socket.on('error', handleError);

    return () => {
      socket.off('game_start', handleGameStart);
      socket.off('game_state_update', handleGameStateUpdate);
      socket.off('opponent_left', handleOpponentLeft);
      socket.off('rematch_started', handleRematchStarted);
      socket.off('rematch_requested', handleRematchRequested);
      socket.off('error', handleError);
    };
  }, [socket]);

  const createRoom = useCallback(async (): Promise<string> => {
    if (!socket) {
      throw new Error('Socket client is not initialized.');
    }

    await waitForSocketConnection(socket);

    return new Promise<string>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        reject(new Error('Room creation timed out. Please try again.'));
      }, REQUEST_TIMEOUT_MS);

      socket.emit('create_room', {}, (response) => {
        window.clearTimeout(timer);

        if (isErrorPayload(response)) {
          reject(new Error(response.message || 'Failed to create room.'));
          return;
        }

        setRoomCode(response.roomCode);
        roomCodeRef.current = response.roomCode;
        setMyMark(response.mark);
        myMarkRef.current = response.mark;
        setOpponentConnected(false);
        setRematchPending(false);
        setOpponentRequestedRematch(false);
        setGameState({
          board: createEmptyBoard(),
          currentTurn: 'X',
          status: 'waiting',
          result: { winner: null, winningLine: null },
          scores: { X: 0, O: 0, draws: 0 },
        });

        resolve(response.roomCode);
      });
    });
  }, [socket]);

  const joinRoom = useCallback(
    async (code: string): Promise<RoomJoinedPayload> => {
      if (!socket) {
        throw new Error('Socket client is not initialized.');
      }

      const normalizedCode = code.trim().toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(normalizedCode)) {
        throw new Error('Room code must be exactly 6 alphanumeric characters.');
      }

      await waitForSocketConnection(socket);

      return new Promise<RoomJoinedPayload>((resolve, reject) => {
        const timer = window.setTimeout(() => {
          reject(new Error('Joining room timed out. Please try again.'));
        }, REQUEST_TIMEOUT_MS);

        socket.emit('join_room', { roomCode: normalizedCode }, (response) => {
          window.clearTimeout(timer);

          if (isErrorPayload(response)) {
            reject(new Error(response.message || 'Failed to join room.'));
            return;
          }

          setRoomCode(response.roomCode);
          roomCodeRef.current = response.roomCode;
          setMyMark(response.mark);
          myMarkRef.current = response.mark;
          setOpponentConnected(true);
          setRematchPending(false);
          setOpponentRequestedRematch(false);

          resolve(response);
        });
      });
    },
    [socket]
  );

  const makeMove = useCallback(
    (index: number) => {
      if (!socket || !socket.connected || !roomCodeRef.current || !gameState) {
        return;
      }
      if (!opponentConnected || gameState.status !== 'active') {
        return;
      }
      if (myMarkRef.current !== gameState.currentTurn) {
        return;
      }

      const validation = validateMove(
        gameState.board,
        index,
        gameState.currentTurn
      );
      if (!validation.valid) {
        return;
      }

      socket.emit('make_move', {
        roomCode: roomCodeRef.current,
        index,
      });
    },
    [socket, gameState, opponentConnected]
  );

  const requestRematch = useCallback(() => {
    if (
      !socket ||
      !socket.connected ||
      !roomCodeRef.current ||
      !opponentConnected ||
      rematchPending
    ) {
      return;
    }

    setRematchPending(true);
    socket.emit('request_rematch', { roomCode: roomCodeRef.current });
  }, [socket, opponentConnected, rematchPending]);

  const leaveRoom = useCallback(() => {
    const activeCode = roomCodeRef.current;
    if (socket && socket.connected && activeCode) {
      socket.emit('leave_room', { roomCode: activeCode });
    }

    roomCodeRef.current = null;
    myMarkRef.current = null;
    setRoomCode(null);
    setMyMark(null);
    setGameState(null);
    setOpponentConnected(false);
    setRematchPending(false);
    setOpponentRequestedRematch(false);
  }, [socket]);

  return {
    roomCode,
    myMark,
    gameState,
    opponentConnected,
    rematchPending,
    opponentRequestedRematch,
    createRoom,
    joinRoom,
    makeMove,
    requestRematch,
    leaveRoom,
  };
}
