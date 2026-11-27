import React, { useEffect, useState } from 'react';
import clsx from 'clsx';

export interface OnlineLobbyProps {
  isConnected: boolean;
  isConnecting: boolean;
  connectionError: string | null;
  initialRoomCode?: string;
  onCreateRoom: () => Promise<void>;
  onJoinRoom: (code: string) => Promise<void>;
  onBack: () => void;
  onRetryConnection?: () => void;
}

const ROOM_CODE_REGEX = /^[A-Z0-9]{6}$/;

/**
 * Lobby screen for creating a new multiplayer room or joining via a 6-character code.
 */
export const OnlineLobby: React.FC<OnlineLobbyProps> = ({
  isConnected,
  isConnecting,
  connectionError,
  initialRoomCode = '',
  onCreateRoom,
  onJoinRoom,
  onBack,
  onRetryConnection,
}) => {
  const [roomCodeInput, setRoomCodeInput] = useState(() =>
    initialRoomCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
  );
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (initialRoomCode) {
      setRoomCodeInput(
        initialRoomCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
      );
    }
  }, [initialRoomCode]);

  const isCodeValid = ROOM_CODE_REGEX.test(roomCodeInput);
  const isBusy = isCreating || isJoining;

  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const sanitized = e.target.value
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6);
    setRoomCodeInput(sanitized);
    if (errorMessage) {
      setErrorMessage(null);
    }
  };

  const handleCreate = async () => {
    if (isBusy) return;
    setErrorMessage(null);
    setIsCreating(true);
    try {
      await onCreateRoom();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to create room.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;

    if (!isCodeValid) {
      setErrorMessage('Enter a valid 6-character alphanumeric room code.');
      return;
    }

    setErrorMessage(null);
    setIsJoining(true);
    try {
      await onJoinRoom(roomCodeInput);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to join room.'
      );
    } finally {
      setIsJoining(false);
    }
  };

  const activeError = errorMessage || connectionError;

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center px-4 py-8 bg-gray-950 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 right-0 h-80 w-80 rounded-full bg-rose-500/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 left-0 h-80 w-80 rounded-full bg-cyan-500/10 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-md animate-slide-up">
        {/* Top Navigation Row */}
        <div className="flex items-center justify-between mb-6">
          <button
            type="button"
            onClick={onBack}
            disabled={isBusy}
            className={clsx(
              'inline-flex items-center gap-2 min-h-[48px] px-4 py-2 rounded-xl',
              'bg-gray-900 border border-gray-800 text-gray-300 text-sm font-medium',
              'hover:bg-gray-800 hover:text-white transition-colors',
              'disabled:opacity-50 disabled:cursor-not-allowed'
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
            Back
          </button>

          {/* Server Connection Status Pill */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-900 border border-gray-800 text-xs font-medium">
            <span
              className={clsx(
                'h-2 w-2 rounded-full',
                isConnected
                  ? 'bg-emerald-400'
                  : isConnecting
                  ? 'bg-amber-400 animate-pulse'
                  : 'bg-rose-500'
              )}
            />
            <span
              className={clsx(
                isConnected
                  ? 'text-emerald-400'
                  : isConnecting
                  ? 'text-amber-300'
                  : 'text-rose-400'
              )}
            >
              {isConnected
                ? 'Server Connected'
                : isConnecting
                ? 'Connecting...'
                : 'Disconnected'}
            </span>
          </div>
        </div>

        {/* Main Card */}
        <div className="rounded-2xl bg-gray-900/95 border border-gray-800 p-6 sm:p-7 shadow-2xl">
          <h1 className="text-2xl font-bold text-white mb-1">Online Lobby</h1>
          <p className="text-sm text-gray-400 mb-6">
            Start a private match or enter a friend&apos;s room code.
          </p>

          {/* Error Banner */}
          {activeError && (
            <div
              role="alert"
              className="mb-5 rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-300 flex items-start justify-between gap-3"
            >
              <span>{activeError}</span>
              {connectionError && !isConnected && onRetryConnection && (
                <button
                  type="button"
                  onClick={onRetryConnection}
                  className="shrink-0 text-xs font-semibold text-rose-200 underline hover:text-white"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {/* Section 1: Create Room */}
          <div className="mb-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2.5">
              Host a New Match
            </h2>
            <button
              type="button"
              onClick={handleCreate}
              disabled={isBusy}
              className={clsx(
                'w-full min-h-[52px] px-5 py-3 rounded-xl font-semibold text-white',
                'bg-gradient-to-r from-cyan-600 to-cyan-500 hover:from-cyan-500 hover:to-cyan-400',
                'shadow-lg shadow-cyan-500/20 transition-all duration-150',
                'active:scale-[0.98] flex items-center justify-center gap-2.5',
                'disabled:opacity-60 disabled:cursor-not-allowed'
              )}
            >
              {isCreating ? (
                <>
                  <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Creating Room...
                </>
              ) : (
                <>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-5 w-5"
                    aria-hidden="true"
                  >
                    <path d="M5 12h14" />
                    <path d="M12 5v14" />
                  </svg>
                  Create Room
                </>
              )}
            </button>
          </div>

          {/* Divider */}
          <div className="relative flex items-center py-2 mb-6">
            <div className="flex-grow border-t border-gray-800" />
            <span className="mx-4 text-xs font-semibold uppercase tracking-widest text-gray-500">
              OR
            </span>
            <div className="flex-grow border-t border-gray-800" />
          </div>

          {/* Section 2: Join Room */}
          <form onSubmit={handleJoinSubmit} noValidate>
            <div className="flex items-center justify-between mb-2.5">
              <label
                htmlFor="room-code-input"
                className="text-xs font-semibold uppercase tracking-wider text-gray-400"
              >
                Join with Room Code
              </label>
              <span className="text-xs font-mono text-gray-500">
                {roomCodeInput.length}/6
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="room-code-input"
                type="text"
                value={roomCodeInput}
                onChange={handleCodeChange}
                placeholder="ABC123"
                maxLength={6}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                disabled={isBusy}
                aria-invalid={Boolean(errorMessage)}
                className={clsx(
                  'w-full min-h-[52px] px-4 py-3 rounded-xl bg-gray-950 border',
                  'font-mono text-xl font-bold tracking-[0.25em] text-center uppercase text-white placeholder:text-gray-600',
                  'focus:outline-none focus:ring-2 transition-all',
                  errorMessage
                    ? 'border-rose-500/70 focus:ring-rose-500/40'
                    : 'border-gray-700 focus:border-rose-500 focus:ring-rose-500/30',
                  'disabled:opacity-60'
                )}
              />

              <button
                type="submit"
                disabled={!isCodeValid || isBusy}
                className={clsx(
                  'sm:w-36 shrink-0 min-h-[52px] px-5 py-3 rounded-xl font-semibold text-white',
                  'bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400',
                  'shadow-lg shadow-rose-500/20 transition-all duration-150',
                  'active:scale-[0.98] flex items-center justify-center gap-2',
                  'disabled:opacity-45 disabled:cursor-not-allowed disabled:shadow-none'
                )}
              >
                {isJoining ? (
                  <>
                    <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    Joining...
                  </>
                ) : (
                  'Join'
                )}
              </button>
            </div>
            <p className="mt-2.5 text-xs text-gray-500">
              Code must be 6 letters or numbers (e.g., X7K9P2).
            </p>
          </form>
        </div>
      </div>
    </div>
  );
};
