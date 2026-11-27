import React from 'react';
import clsx from 'clsx';
import type { PlayerMark, Scores } from '@tictactoe/shared';

export interface ScoreBoardProps {
  scores: Scores;
  playerXLabel: string;
  playerOLabel: string;
  currentTurn?: PlayerMark;
  isGameActive?: boolean;
}

/**
 * Compact score display showing X wins, draws, and O wins with animated counters.
 */
export const ScoreBoard: React.FC<ScoreBoardProps> = ({
  scores,
  playerXLabel,
  playerOLabel,
  currentTurn,
  isGameActive = false,
}) => {
  return (
    <div
      className="grid grid-cols-3 gap-2.5 sm:gap-3 w-full max-w-md mx-auto"
      aria-label="Scoreboard"
    >
      {/* Player X Score */}
      <div
        className={clsx(
          'rounded-xl px-3 py-2.5 text-center border transition-all duration-200',
          isGameActive && currentTurn === 'X'
            ? 'bg-cyan-500/15 border-cyan-400/60 shadow-md shadow-cyan-500/10'
            : 'bg-gray-900/90 border-gray-800'
        )}
      >
        <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-cyan-400 truncate">
          <span>X</span>
          <span className="text-gray-400 font-medium truncate">
            {playerXLabel}
          </span>
        </div>
        <div
          key={`x-${scores.X}`}
          className="mt-0.5 text-xl sm:text-2xl font-extrabold font-mono text-white animate-score-pop"
        >
          {scores.X}
        </div>
      </div>

      {/* Draws Score */}
      <div className="rounded-xl px-3 py-2.5 text-center bg-gray-900/90 border border-gray-800">
        <div className="text-xs font-semibold text-gray-400">Draws</div>
        <div
          key={`d-${scores.draws}`}
          className="mt-0.5 text-xl sm:text-2xl font-extrabold font-mono text-gray-200 animate-score-pop"
        >
          {scores.draws}
        </div>
      </div>

      {/* Player O Score */}
      <div
        className={clsx(
          'rounded-xl px-3 py-2.5 text-center border transition-all duration-200',
          isGameActive && currentTurn === 'O'
            ? 'bg-rose-500/15 border-rose-400/60 shadow-md shadow-rose-500/10'
            : 'bg-gray-900/90 border-gray-800'
        )}
      >
        <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-rose-400 truncate">
          <span>O</span>
          <span className="text-gray-400 font-medium truncate">
            {playerOLabel}
          </span>
        </div>
        <div
          key={`o-${scores.O}`}
          className="mt-0.5 text-xl sm:text-2xl font-extrabold font-mono text-white animate-score-pop"
        >
          {scores.O}
        </div>
      </div>
    </div>
  );
};
