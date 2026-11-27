import React from 'react';
import clsx from 'clsx';
import type { PlayerMark, WinResult } from '@tictactoe/shared';

export interface PostGameModalProps {
  result: WinResult;
  myMark?: PlayerMark;
  mode: 'offline' | 'online';
  onRematch: () => void;
  onLeave: () => void;
  rematchPending?: boolean;
  opponentRequestedRematch?: boolean;
  opponentConnected?: boolean;
}

/**
 * Post-game overlay modal displaying match outcome, winning mark celebration,
 * and rematch/leave controls.
 */
export const PostGameModal: React.FC<PostGameModalProps> = ({
  result,
  myMark,
  mode,
  onRematch,
  onLeave,
  rematchPending = false,
  opponentRequestedRematch = false,
  opponentConnected = true,
}) => {
  const winner = result.winner;
  const isDraw = winner === 'DRAW';

  let headline = '';
  let subtitle = '';

  if (mode === 'online') {
    if (isDraw) {
      headline = "It's a Draw! 🤝";
      subtitle = 'Evenly matched — play another round!';
    } else if (winner === myMark) {
      headline = 'You Win! 🎉';
      subtitle = 'Brilliant strategy!';
    } else {
      headline = 'You Lose 😔';
      subtitle = 'Shake it off and go for a rematch.';
    }
  } else {
    if (isDraw) {
      headline = 'Draw!';
      subtitle = 'No winner this round — try again!';
    } else if (winner === 'X') {
      headline = 'X Wins!';
      subtitle = 'Player X takes the round!';
    } else {
      headline = 'O Wins!';
      subtitle = 'Player O takes the round!';
    }
  }

  const rematchDisabled =
    rematchPending || (mode === 'online' && !opponentConnected);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-game-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-950/75 backdrop-blur-md animate-fade-in"
    >
      <div className="w-full max-w-sm rounded-2xl bg-gray-900 border border-gray-800 p-6 sm:p-7 shadow-2xl text-center animate-slide-up">
        {/* Animated Winner Emblem */}
        <div
          className={clsx(
            'mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-2xl border',
            winner === 'X' &&
              'bg-cyan-500/15 border-cyan-400/40 shadow-lg shadow-cyan-500/20',
            winner === 'O' &&
              'bg-rose-500/15 border-rose-400/40 shadow-lg shadow-rose-500/20',
            isDraw && 'bg-gray-800/80 border-gray-700'
          )}
        >
          {winner === 'X' && (
            <svg viewBox="0 0 100 100" className="h-12 w-12" aria-hidden="true">
              <line
                x1="24"
                y1="24"
                x2="76"
                y2="76"
                stroke="#06b6d4"
                strokeWidth="12"
                strokeLinecap="round"
                className="animate-draw-x-1"
              />
              <line
                x1="76"
                y1="24"
                x2="24"
                y2="76"
                stroke="#06b6d4"
                strokeWidth="12"
                strokeLinecap="round"
                className="animate-draw-x-2"
              />
            </svg>
          )}

          {winner === 'O' && (
            <svg viewBox="0 0 100 100" className="h-12 w-12" aria-hidden="true">
              <circle
                cx="50"
                cy="50"
                r="28"
                fill="none"
                stroke="#f43f5e"
                strokeWidth="12"
                strokeLinecap="round"
                className="animate-draw-o"
              />
            </svg>
          )}

          {isDraw && (
            <div className="flex items-center gap-2">
              <svg viewBox="0 0 100 100" className="h-7 w-7" aria-hidden="true">
                <line
                  x1="22"
                  y1="22"
                  x2="78"
                  y2="78"
                  stroke="#06b6d4"
                  strokeWidth="14"
                  strokeLinecap="round"
                />
                <line
                  x1="78"
                  y1="22"
                  x2="22"
                  y2="78"
                  stroke="#06b6d4"
                  strokeWidth="14"
                  strokeLinecap="round"
                />
              </svg>
              <svg viewBox="0 0 100 100" className="h-7 w-7" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r="28"
                  fill="none"
                  stroke="#f43f5e"
                  strokeWidth="14"
                />
              </svg>
            </div>
          )}
        </div>

        <h2
          id="post-game-title"
          className="text-2xl sm:text-3xl font-extrabold text-white mb-1.5"
        >
          {headline}
        </h2>
        <p className="text-sm text-gray-400 mb-5">{subtitle}</p>

        {/* Online Rematch Prompt */}
        {mode === 'online' && !opponentConnected && (
          <div className="mb-4 rounded-xl bg-amber-500/10 border border-amber-500/30 px-3.5 py-2.5 text-xs font-medium text-amber-300">
            Opponent has left the room.
          </div>
        )}

        {mode === 'online' &&
          opponentConnected &&
          opponentRequestedRematch &&
          !rematchPending && (
            <div className="mb-4 rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-3.5 py-2.5 text-xs font-semibold text-emerald-300 animate-pulse">
              Opponent wants a rematch!
            </div>
          )}

        {/* Action Buttons */}
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onRematch}
            disabled={rematchDisabled}
            className={clsx(
              'w-full min-h-[48px] px-5 py-3 rounded-xl font-semibold text-white',
              'bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400',
              'shadow-lg shadow-emerald-500/20 transition-all active:scale-[0.98]',
              'flex items-center justify-center gap-2',
              'disabled:opacity-55 disabled:cursor-not-allowed disabled:shadow-none'
            )}
          >
            {rematchPending ? (
              <>
                <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                Waiting for opponent...
              </>
            ) : (
              'Play Again'
            )}
          </button>

          <button
            type="button"
            onClick={onLeave}
            className={clsx(
              'w-full min-h-[48px] px-5 py-3 rounded-xl font-semibold text-sm',
              'border border-rose-500/40 text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/70',
              'transition-colors active:scale-[0.98]'
            )}
          >
            Leave Game
          </button>
        </div>
      </div>
    </div>
  );
};
