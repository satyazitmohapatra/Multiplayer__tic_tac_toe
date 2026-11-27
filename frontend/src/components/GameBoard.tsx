import React, { useEffect, useState } from 'react';
import clsx from 'clsx';
import type { GameState, PlayerMark } from '@tictactoe/shared';
import { GameCell } from './GameCell';
import { ScoreBoard } from './ScoreBoard';
import { PostGameModal } from './PostGameModal';

export interface GameBoardProps {
  mode: 'offline' | 'online';
  gameState: GameState;
  myMark?: PlayerMark;
  roomCode?: string;
  isMyTurn: boolean;
  onCellClick: (index: number) => void;
  onRematch: () => void;
  onLeave: () => void;
  rematchPending?: boolean;
  opponentRequestedRematch?: boolean;
  opponentConnected?: boolean;
  onResetScores?: () => void;
}

/**
 * Unified 3x3 Tic-Tac-Toe game board for both offline pass-and-play and online multiplayer.
 */
export const GameBoard: React.FC<GameBoardProps> = ({
  mode,
  gameState,
  myMark,
  roomCode,
  isMyTurn,
  onCellClick,
  onRematch,
  onLeave,
  rematchPending = false,
  opponentRequestedRematch = false,
  opponentConnected = true,
  onResetScores,
}) => {
  const [showPostGameModal, setShowPostGameModal] = useState(false);

  const isGameFinished =
    gameState.status === 'finished' && gameState.result.winner !== null;
  const isGameActive = gameState.status === 'active';

  // Delay modal slightly on game end so players see the final stroke & winning line glow.
  useEffect(() => {
    if (!isGameFinished) {
      setShowPostGameModal(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setShowPostGameModal(true);
    }, 480);

    return () => window.clearTimeout(timer);
  }, [isGameFinished]);

  const playerXLabel =
    mode === 'online'
      ? myMark === 'X'
        ? 'You'
        : 'Opponent'
      : 'Player X';
  const playerOLabel =
    mode === 'online'
      ? myMark === 'O'
        ? 'You'
        : 'Opponent'
      : 'Player O';

  const canClickBoard =
    isGameActive &&
    isMyTurn &&
    (mode === 'offline' || opponentConnected);

  const winningSet = new Set(gameState.result.winningLine ?? []);

  const renderTurnLabel = () => {
    if (mode === 'online' && !opponentConnected) {
      return 'Opponent left the game';
    }
    if (isGameFinished) {
      if (gameState.result.winner === 'DRAW') {
        return "It's a Draw!";
      }
      if (mode === 'online') {
        return gameState.result.winner === myMark ? 'You Win!' : 'Opponent Wins!';
      }
      return `Player ${gameState.result.winner} Wins!`;
    }
    if (mode === 'online') {
      return isMyTurn
        ? `Your Turn (${gameState.currentTurn})`
        : `Opponent's Turn (${gameState.currentTurn})`;
    }
    return `Player ${gameState.currentTurn}'s Turn`;
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center px-4 py-6 sm:py-8 bg-gray-950 overflow-hidden">
      {/* Subtle ambient glow matched to current turn */}
      <div
        aria-hidden="true"
        className={clsx(
          'pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 h-72 w-72 rounded-full blur-3xl transition-colors duration-500',
          gameState.currentTurn === 'X' ? 'bg-cyan-500/10' : 'bg-rose-500/10'
        )}
      />

      <div className="relative z-10 w-full max-w-md flex flex-col gap-4 sm:gap-5 animate-fade-in">
        {/* Top Bar: Leave & Mode Badge */}
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onLeave}
            className={clsx(
              'inline-flex items-center gap-1.5 min-h-[48px] px-3.5 py-2 rounded-xl',
              'bg-gray-900 border border-gray-800 text-gray-300 text-sm font-medium',
              'hover:bg-gray-800 hover:text-white transition-colors active:scale-[0.98]'
            )}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
            Leave
          </button>

          <div className="flex items-center gap-2">
            <span
              className={clsx(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border',
                mode === 'online'
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                  : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300'
              )}
            >
              {mode === 'online' ? (
                <>
                  <span
                    className={clsx(
                      'h-1.5 w-1.5 rounded-full',
                      opponentConnected ? 'bg-emerald-400' : 'bg-amber-400'
                    )}
                  />
                  Online
                  {roomCode && (
                    <span className="font-mono text-white/90 ml-0.5">
                      #{roomCode}
                    </span>
                  )}
                </>
              ) : (
                'Offline • Pass & Play'
              )}
            </span>
          </div>
        </header>

        {/* Player Badges & Pulsing Turn Indicator */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            {/* Player X Badge */}
            <div
              className={clsx(
                'flex items-center gap-2 px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-all',
                isGameActive && gameState.currentTurn === 'X'
                  ? 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200'
                  : 'bg-gray-900/80 border-gray-800 text-gray-400'
              )}
            >
              <span className="font-bold text-cyan-400">X</span>
              <span>{playerXLabel}</span>
            </div>

            {/* Turn Indicator Pill */}
            <div
              className={clsx(
                'inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs sm:text-sm font-semibold',
                mode === 'online' && !opponentConnected
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                  : gameState.currentTurn === 'X'
                  ? 'bg-gray-900 border-cyan-500/35 text-cyan-300'
                  : 'bg-gray-900 border-rose-500/35 text-rose-300'
              )}
            >
              {isGameActive && opponentConnected && (
                <span className="relative flex h-2.5 w-2.5">
                  <span
                    className={clsx(
                      'absolute inline-flex h-full w-full rounded-full animate-turn-ring',
                      gameState.currentTurn === 'X'
                        ? 'bg-cyan-400'
                        : 'bg-rose-400'
                    )}
                  />
                  <span
                    className={clsx(
                      'relative inline-flex rounded-full h-2.5 w-2.5',
                      gameState.currentTurn === 'X'
                        ? 'bg-cyan-400'
                        : 'bg-rose-400'
                    )}
                  />
                </span>
              )}
              <span>{renderTurnLabel()}</span>
            </div>

            {/* Player O Badge */}
            <div
              className={clsx(
                'flex items-center gap-2 px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-all',
                isGameActive && gameState.currentTurn === 'O'
                  ? 'bg-rose-500/15 border-rose-400/60 text-rose-200'
                  : 'bg-gray-900/80 border-gray-800 text-gray-400'
              )}
            >
              <span className="font-bold text-rose-400">O</span>
              <span>{playerOLabel}</span>
            </div>
          </div>

          {/* Scoreboard */}
          <ScoreBoard
            scores={gameState.scores}
            playerXLabel={playerXLabel}
            playerOLabel={playerOLabel}
            currentTurn={gameState.currentTurn}
            isGameActive={isGameActive}
          />
        </div>

        {/* Opponent Disconnected Banner */}
        {mode === 'online' && !opponentConnected && (
          <div
            role="status"
            className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-3 flex items-center justify-between gap-3 text-sm text-amber-200"
          >
            <span>Opponent disconnected from the room.</span>
            <button
              type="button"
              onClick={onLeave}
              className="shrink-0 min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-semibold text-xs transition-colors"
            >
              Back to Lobby
            </button>
          </div>
        )}

        {/* 3x3 Board Grid */}
        <div
          className={clsx(
            'w-full max-w-md aspect-square mx-auto p-3 sm:p-4 rounded-2xl sm:rounded-3xl',
            'bg-gray-900/95 border border-gray-800 shadow-2xl',
            'grid grid-cols-3 grid-rows-3 gap-2.5 sm:gap-3.5'
          )}
          role="grid"
          aria-label="Tic Tac Toe Board"
        >
          {gameState.board.map((cellValue, index) => (
            <GameCell
              key={index}
              index={index}
              value={cellValue}
              isWinning={winningSet.has(index)}
              isDisabled={!canClickBoard}
              onClick={onCellClick}
            />
          ))}
        </div>

        {/* Bottom Controls */}
        <div className="flex items-center justify-between gap-3 pt-1">
          {mode === 'offline' ? (
            <>
              <button
                type="button"
                onClick={onRematch}
                className={clsx(
                  'flex-1 min-h-[48px] px-4 py-2.5 rounded-xl text-sm font-semibold',
                  'bg-gray-900 hover:bg-gray-800 border border-gray-800 text-gray-200',
                  'transition-colors active:scale-[0.98]'
                )}
              >
                New Round
              </button>
              {onResetScores && (
                <button
                  type="button"
                  onClick={onResetScores}
                  className={clsx(
                    'min-h-[48px] px-4 py-2.5 rounded-xl text-sm font-semibold',
                    'bg-gray-900 hover:bg-gray-800 border border-gray-800 text-gray-400 hover:text-rose-300',
                    'transition-colors active:scale-[0.98]'
                  )}
                >
                  Reset Scores
                </button>
              )}
            </>
          ) : (
            <p className="w-full text-center text-xs text-gray-500">
              {opponentConnected
                ? isMyTurn
                  ? 'Tap any empty square to place your mark.'
                  : 'Waiting for opponent to make a move...'
                : 'Return to the lobby to start a new match.'}
            </p>
          )}
        </div>
      </div>

      {/* Post-Game Modal Overlay */}
      {isGameFinished && showPostGameModal && (
        <PostGameModal
          result={gameState.result}
          myMark={myMark}
          mode={mode}
          onRematch={onRematch}
          onLeave={onLeave}
          rematchPending={rematchPending}
          opponentRequestedRematch={opponentRequestedRematch}
          opponentConnected={opponentConnected}
        />
      )}
    </div>
  );
};
