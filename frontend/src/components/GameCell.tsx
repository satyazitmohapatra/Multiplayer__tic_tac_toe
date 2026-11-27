import React from 'react';
import clsx from 'clsx';
import type { CellValue } from '@tictactoe/shared';

export interface GameCellProps {
  value: CellValue;
  index: number;
  isWinning: boolean;
  isDisabled: boolean;
  onClick: (index: number) => void;
}

/**
 * Renders an individual 3x3 board cell with animated SVG stroke marks
 * and winning highlight states.
 */
export const GameCell: React.FC<GameCellProps> = ({
  value,
  index,
  isWinning,
  isDisabled,
  onClick,
}) => {
  const row = Math.floor(index / 3) + 1;
  const col = (index % 3) + 1;
  const cellOccupied = value !== null;
  const cannotClick = isDisabled || cellOccupied;

  return (
    <button
      type="button"
      onClick={() => onClick(index)}
      disabled={cannotClick}
      aria-label={`Row ${row}, Column ${col}: ${value ?? 'empty'}`}
      className={clsx(
        'relative w-full h-full aspect-square min-h-[48px] min-w-[48px] rounded-xl sm:rounded-2xl',
        'flex items-center justify-center border select-none',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400',
        isWinning
          ? 'bg-emerald-500/15 border-emerald-400/80 winning-cell-glow animate-win-pulse z-10'
          : 'bg-gray-950/90 border-gray-800/90',
        !cannotClick && 'game-cell-interactive cursor-pointer',
        cannotClick && !isWinning && 'cursor-default'
      )}
    >
      {value === 'X' && (
        <svg
          viewBox="0 0 100 100"
          className={clsx(
            'w-[62%] h-[62%] animate-cell-pop',
            isWinning && 'drop-shadow-[0_0_12px_rgba(6,182,212,0.75)]'
          )}
          aria-hidden="true"
        >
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

      {value === 'O' && (
        <svg
          viewBox="0 0 100 100"
          className={clsx(
            'w-[62%] h-[62%] animate-cell-pop',
            isWinning && 'drop-shadow-[0_0_12px_rgba(244,63,94,0.75)]'
          )}
          aria-hidden="true"
        >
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
    </button>
  );
};
