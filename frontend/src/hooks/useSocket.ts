import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@tictactoe/shared';

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export interface UseSocketReturn {
  socket: GameSocket | null;
  isConnected: boolean;
  isConnecting: boolean;
  connectionError: string | null;
  connect: () => GameSocket;
  disconnect: () => void;
}

/**
 * Resolves the Socket.IO server URL from environment variables
 * or falls back to the current origin (handled by Vite proxy in dev).
 */
function getSocketUrl(): string {
  const envUrl = import.meta.env.VITE_SOCKET_URL;
  if (typeof envUrl === 'string' && envUrl.trim().length > 0) {
    return envUrl.trim();
  }
  return window.location.origin;
}

/**
 * Custom hook managing a lazy Socket.IO client connection.
 * Does not open any network connection until `connect()` is explicitly invoked.
 */
export function useSocket(): UseSocketReturn {
  const socketRef = useRef<GameSocket | null>(null);
  const [socket, setSocket] = useState<GameSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  const ensureSocket = useCallback((): GameSocket => {
    if (socketRef.current) {
      return socketRef.current;
    }

    const url = getSocketUrl();
    const instance: GameSocket = io(url, {
      autoConnect: false,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      timeout: 8000,
    });

    instance.on('connect', () => {
      setIsConnected(true);
      setIsConnecting(false);
      setConnectionError(null);
    });

    instance.on('disconnect', (reason) => {
      setIsConnected(false);
      setIsConnecting(false);
      if (reason === 'io server disconnect') {
        setConnectionError('Disconnected by game server.');
      }
    });

    instance.on('connect_error', (err) => {
      setIsConnected(false);
      setIsConnecting(false);
      setConnectionError(
        err?.message
          ? `Connection failed: ${err.message}`
          : 'Unable to reach game server.'
      );
    });

    instance.io.on('reconnect_attempt', () => {
      setIsConnecting(true);
      setConnectionError(null);
    });

    instance.io.on('reconnect_failed', () => {
      setIsConnecting(false);
      setConnectionError('Unable to reconnect to the game server.');
    });

    socketRef.current = instance;
    setSocket(instance);
    return instance;
  }, []);

  const connect = useCallback((): GameSocket => {
    const instance = ensureSocket();
    if (!instance.connected) {
      setConnectionError(null);
      setIsConnecting(true);
      instance.connect();
    } else {
      setIsConnected(true);
      setIsConnecting(false);
    }
    return instance;
  }, [ensureSocket]);

  const disconnect = useCallback(() => {
    const instance = socketRef.current;
    if (!instance) {
      return;
    }

    instance.removeAllListeners();
    instance.io.off('reconnect_attempt');
    instance.io.off('reconnect_failed');
    instance.disconnect();

    socketRef.current = null;
    setSocket(null);
    setIsConnected(false);
    setIsConnecting(false);
    setConnectionError(null);
  }, []);

  useEffect(() => {
    return () => {
      const instance = socketRef.current;
      if (instance) {
        instance.removeAllListeners();
        instance.io.off('reconnect_attempt');
        instance.io.off('reconnect_failed');
        instance.disconnect();
        socketRef.current = null;
      }
    };
  }, []);

  return {
    socket,
    isConnected,
    isConnecting,
    connectionError,
    connect,
    disconnect,
  };
}
