import React, { useCallback, useEffect, useState } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import { ModeSelection } from './components/ModeSelection';
import { OnlineLobby } from './components/OnlineLobby';
import { WaitingRoom } from './components/WaitingRoom';
import { GameBoard } from './components/GameBoard';
import { useSocket } from './hooks/useSocket';
import { useOfflineGame } from './hooks/useOfflineGame';
import { useOnlineGame } from './hooks/useOnlineGame';

type AppView =
  | 'mode-select'
  | 'offline-game'
  | 'online-lobby'
  | 'online-waiting'
  | 'online-game';

function getInitialRoomCodeFromUrl(): string {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('room');
  if (!raw) return '';
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

/**
 * Root application managing navigation views, offline/online game state,
 * lazy Socket.IO lifecycle, and user notifications.
 */
export const App: React.FC = () => {
  const [initialInvite] = useState<string>(() => getInitialRoomCodeFromUrl());
  const [view, setView] = useState<AppView>(() =>
    initialInvite ? 'online-lobby' : 'mode-select'
  );
  const [pendingAutoJoinCode, setPendingAutoJoinCode] = useState<string | null>(
    () => (/^[A-Z0-9]{6}$/.test(initialInvite) ? initialInvite : null)
  );

  const {
    socket,
    isConnected,
    isConnecting,
    connectionError,
    connect,
    disconnect,
  } = useSocket();

  const offlineGame = useOfflineGame();

  const onlineGame = useOnlineGame(socket, {
    onGameStart: () => {
      setView('online-game');
      toast.success('Opponent connected! Match started.');
    },
    onOpponentLeft: (payload) => {
      toast.error(payload.message || 'Opponent left the game.');
    },
    onRematchRequested: () => {
      toast('Opponent wants a rematch!', { icon: '🔄' });
    },
    onRematchStarted: () => {
      toast.success('Rematch started!');
    },
    onError: (err) => {
      toast.error(err.message || 'Something went wrong.');
    },
  });

  // Clean ?room= query param from URL and lazily initiate socket when deep-linked.
  useEffect(() => {
    if (initialInvite) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [initialInvite]);

  useEffect(() => {
    if (
      (view === 'online-lobby' ||
        view === 'online-waiting' ||
        view === 'online-game') &&
      !socket
    ) {
      connect();
    }
  }, [view, socket, connect]);

  // Auto-join invited room once socket connection is ready.
  useEffect(() => {
    if (
      view === 'online-lobby' &&
      isConnected &&
      pendingAutoJoinCode &&
      /^[A-Z0-9]{6}$/.test(pendingAutoJoinCode)
    ) {
      const codeToJoin = pendingAutoJoinCode;
      setPendingAutoJoinCode(null);

      onlineGame.joinRoom(codeToJoin).catch((err) => {
        toast.error(
          err instanceof Error ? err.message : 'Unable to join invited room.'
        );
      });
    }
  }, [view, isConnected, pendingAutoJoinCode, onlineGame]);

  const handleSelectOffline = useCallback(() => {
    offlineGame.resetGame();
    setView('offline-game');
  }, [offlineGame]);

  const handleSelectOnline = useCallback(() => {
    connect();
    setView('online-lobby');
  }, [connect]);

  const handleBackToModeSelect = useCallback(() => {
    setPendingAutoJoinCode(null);
    onlineGame.leaveRoom();
    disconnect();
    setView('mode-select');
  }, [onlineGame, disconnect]);

  const handleCreateRoom = useCallback(async () => {
    connect();
    await onlineGame.createRoom();
    setView('online-waiting');
  }, [connect, onlineGame]);

  const handleJoinRoom = useCallback(
    async (code: string) => {
      connect();
      await onlineGame.joinRoom(code);
    },
    [connect, onlineGame]
  );

  const handleCancelWaiting = useCallback(() => {
    onlineGame.leaveRoom();
    setView('online-lobby');
  }, [onlineGame]);

  const handleLeaveOnlineGame = useCallback(() => {
    onlineGame.leaveRoom();
    setView('online-lobby');
  }, [onlineGame]);

  const handleLeaveOfflineGame = useCallback(() => {
    offlineGame.resetGame();
    setView('mode-select');
  }, [offlineGame]);

  const handleResetOfflineScores = useCallback(() => {
    offlineGame.resetGame();
    toast.success('Scores reset.');
  }, [offlineGame]);

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3000,
          style: {
            background: '#111827',
            color: '#f3f4f6',
            border: '1px solid #1f2937',
            borderRadius: '0.75rem',
            fontSize: '0.875rem',
          },
          success: {
            iconTheme: {
              primary: '#10b981',
              secondary: '#111827',
            },
          },
          error: {
            iconTheme: {
              primary: '#f43f5e',
              secondary: '#111827',
            },
          },
        }}
      />

      {view === 'mode-select' && (
        <ModeSelection
          onSelectOffline={handleSelectOffline}
          onSelectOnline={handleSelectOnline}
        />
      )}

      {view === 'offline-game' && (
        <GameBoard
          mode="offline"
          gameState={offlineGame.gameState}
          isMyTurn={offlineGame.gameState.status === 'active'}
          onCellClick={offlineGame.makeMove}
          onRematch={offlineGame.newGame}
          onLeave={handleLeaveOfflineGame}
          onResetScores={handleResetOfflineScores}
        />
      )}

      {view === 'online-lobby' && (
        <OnlineLobby
          isConnected={isConnected}
          isConnecting={isConnecting}
          connectionError={connectionError}
          initialRoomCode={initialInvite}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onBack={handleBackToModeSelect}
          onRetryConnection={connect}
        />
      )}

      {view === 'online-waiting' && onlineGame.roomCode && (
        <WaitingRoom
          roomCode={onlineGame.roomCode}
          onCancel={handleCancelWaiting}
        />
      )}

      {view === 'online-game' && onlineGame.gameState && (
        <GameBoard
          mode="online"
          gameState={onlineGame.gameState}
          myMark={onlineGame.myMark ?? undefined}
          roomCode={onlineGame.roomCode ?? undefined}
          isMyTurn={
            onlineGame.gameState.status === 'active' &&
            onlineGame.opponentConnected &&
            onlineGame.myMark === onlineGame.gameState.currentTurn
          }
          onCellClick={onlineGame.makeMove}
          onRematch={onlineGame.requestRematch}
          onLeave={handleLeaveOnlineGame}
          rematchPending={onlineGame.rematchPending}
          opponentRequestedRematch={onlineGame.opponentRequestedRematch}
          opponentConnected={onlineGame.opponentConnected}
        />
      )}

      <footer className="w-full py-4 px-4 text-center text-xs text-gray-500 border-t border-gray-900/80">
        Created, Powered &amp; Sponsored by{' '}
        <span className="font-semibold text-gray-300">Satyajit Mohapatra</span>
      </footer>
    </div>
  );
};

export default App;
