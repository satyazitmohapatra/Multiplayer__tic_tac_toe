import React from 'react';
import clsx from 'clsx';

export interface ModeSelectionProps {
  onSelectOffline: () => void;
  onSelectOnline: () => void;
}

/**
 * Landing screen allowing players to choose between local pass-and-play
 * and real-time online multiplayer.
 */
export const ModeSelection: React.FC<ModeSelectionProps> = ({
  onSelectOffline,
  onSelectOnline,
}) => {
  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center px-4 py-10 overflow-hidden bg-gray-950">
      {/* Ambient background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-rose-500/10 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-2xl flex flex-col items-center text-center animate-fade-in">
        {/* Decorative floating X / O emblems */}
        <div className="mb-6 flex items-center gap-4 animate-float-slow">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/10 border border-cyan-500/30 shadow-lg shadow-cyan-500/10">
            <svg viewBox="0 0 100 100" className="h-7 w-7" aria-hidden="true">
              <line
                x1="24"
                y1="24"
                x2="76"
                y2="76"
                stroke="#06b6d4"
                strokeWidth="12"
                strokeLinecap="round"
              />
              <line
                x1="76"
                y1="24"
                x2="24"
                y2="76"
                stroke="#06b6d4"
                strokeWidth="12"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <span className="text-xs font-semibold uppercase tracking-[0.25em] text-gray-500">
            vs
          </span>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/10 border border-rose-500/30 shadow-lg shadow-rose-500/10">
            <svg viewBox="0 0 100 100" className="h-7 w-7" aria-hidden="true">
              <circle
                cx="50"
                cy="50"
                r="26"
                fill="none"
                stroke="#f43f5e"
                strokeWidth="12"
              />
            </svg>
          </div>
        </div>

        {/* App Title */}
        <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-white mb-3">
          <span className="bg-gradient-to-r from-cyan-400 via-white to-rose-400 bg-clip-text text-transparent">
            Tic Tac Toe
          </span>
        </h1>
        <p className="text-sm sm:text-base text-gray-400 max-w-md mb-10">
          Choose how you want to play. Challenge a friend right beside you or
          create an instant online room.
        </p>

        {/* Mode Selection Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 w-full">
          {/* Offline Mode Card */}
          <div className="group rounded-2xl p-[1px] bg-gradient-to-br from-cyan-500/60 via-gray-700/60 to-cyan-400/20 hover:from-cyan-400 hover:via-cyan-500/50 hover:to-cyan-300/40 transition-all duration-300 shadow-lg hover:shadow-cyan-500/15">
            <button
              type="button"
              onClick={onSelectOffline}
              className={clsx(
                'w-full min-h-[140px] sm:min-h-[164px] rounded-[15px] bg-gray-900/95 p-6',
                'flex flex-col items-start justify-between text-left',
                'transition-all duration-200 group-hover:bg-gray-900/85',
                'group-hover:-translate-y-0.5 active:scale-[0.98]',
                'focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400'
              )}
            >
              <div className="flex w-full items-center justify-between mb-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400 border border-cyan-500/25 group-hover:scale-105 transition-transform">
                  {/* Two People Icon */}
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-6 w-6"
                    aria-hidden="true"
                  >
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400/90 bg-cyan-500/10 px-2.5 py-1 rounded-full border border-cyan-500/20">
                  Local
                </span>
              </div>

              <div>
                <h2 className="text-xl font-bold text-white mb-1 group-hover:text-cyan-300 transition-colors">
                  Offline Mode
                </h2>
                <p className="text-sm text-gray-400">
                  Pass &amp; Play on same device
                </p>
              </div>
            </button>
          </div>

          {/* Online Mode Card */}
          <div className="group rounded-2xl p-[1px] bg-gradient-to-br from-rose-500/60 via-gray-700/60 to-purple-500/25 hover:from-rose-400 hover:via-rose-500/50 hover:to-purple-400/40 transition-all duration-300 shadow-lg hover:shadow-rose-500/15">
            <button
              type="button"
              onClick={onSelectOnline}
              className={clsx(
                'w-full min-h-[140px] sm:min-h-[164px] rounded-[15px] bg-gray-900/95 p-6',
                'flex flex-col items-start justify-between text-left',
                'transition-all duration-200 group-hover:bg-gray-900/85',
                'group-hover:-translate-y-0.5 active:scale-[0.98]',
                'focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400'
              )}
            >
              <div className="flex w-full items-center justify-between mb-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/25 group-hover:scale-105 transition-transform">
                  {/* Globe Icon */}
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-6 w-6"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
                    <path d="M2 12h20" />
                  </svg>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400/90 bg-rose-500/10 px-2.5 py-1 rounded-full border border-rose-500/20">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-pulse" />
                  Real-time
                </span>
              </div>

              <div>
                <h2 className="text-xl font-bold text-white mb-1 group-hover:text-rose-300 transition-colors">
                  Online Mode
                </h2>
                <p className="text-sm text-gray-400">
                  Play with anyone remotely
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Subtle Footer */}
        <p className="mt-10 text-xs text-gray-600">
          3&times;3 Classic Grid &bull; Instant Rematches &bull; Live Score
          Tracking
        </p>
      </div>
    </div>
  );
};
