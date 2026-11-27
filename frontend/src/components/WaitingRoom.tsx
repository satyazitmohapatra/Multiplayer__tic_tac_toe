import React, { useState } from 'react';
import clsx from 'clsx';
import toast from 'react-hot-toast';

export interface WaitingRoomProps {
  roomCode: string;
  onCancel: () => void;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy execCommand fallback
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Waiting room screen shown to the room creator until an opponent joins.
 */
export const WaitingRoom: React.FC<WaitingRoomProps> = ({
  roomCode,
  onCancel,
}) => {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleCopyCode = async () => {
    const ok = await copyTextToClipboard(roomCode);
    if (ok) {
      setCopiedCode(true);
      toast.success('Room code copied to clipboard!');
      window.setTimeout(() => setCopiedCode(false), 2000);
    } else {
      toast.error('Could not copy room code.');
    }
  };

  const handleShareLink = async () => {
    const shareUrl = `${window.location.origin}/?room=${encodeURIComponent(
      roomCode
    )}`;
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopiedLink(true);
      toast.success('Invite link copied to clipboard!');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } else {
      toast.error('Could not copy invite link.');
    }
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-center px-4 py-8 bg-gray-950 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/4 left-1/2 -translate-x-1/2 h-80 w-80 rounded-full bg-cyan-500/10 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl bg-gray-900/95 border border-gray-800 p-6 sm:p-8 shadow-2xl text-center animate-slide-up">
        {/* Animated Waiting Indicator */}
        <div className="mx-auto mb-6 relative flex h-16 w-16 items-center justify-center">
          <span className="absolute inset-0 rounded-full border-2 border-cyan-400/50 animate-turn-ring" />
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-cyan-500/15 border border-cyan-500/35">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-cyan-400 waiting-dot-1" />
              <span className="h-2 w-2 rounded-full bg-cyan-400 waiting-dot-2" />
              <span className="h-2 w-2 rounded-full bg-cyan-400 waiting-dot-3" />
            </div>
          </div>
        </div>

        <h1 className="text-2xl font-bold text-white mb-1.5">
          Waiting for Opponent
        </h1>
        <p className="text-sm text-gray-400 mb-6">
          Share this room code with a friend. You&apos;ll play as{' '}
          <span className="font-bold text-cyan-400">X</span>.
        </p>

        {/* Large Room Code Display */}
        <div className="rounded-2xl bg-gray-950 border border-gray-800 py-5 px-4 mb-6 shadow-inner">
          <span className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-gray-500 mb-2">
            Room Code
          </span>
          <div className="font-mono text-4xl sm:text-5xl font-extrabold tracking-[0.25em] text-white select-all pl-[0.25em]">
            {roomCode}
          </div>
        </div>

        {/* Copy & Share Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
          <button
            type="button"
            onClick={handleCopyCode}
            className={clsx(
              'min-h-[48px] px-4 py-3 rounded-xl font-semibold text-sm',
              'flex items-center justify-center gap-2 transition-all active:scale-[0.98]',
              copiedCode
                ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300'
                : 'bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-300'
            )}
          >
            {copiedCode ? (
              <>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
                Copied!
              </>
            ) : (
              <>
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
                  <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                  <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                </svg>
                Copy Code
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleShareLink}
            className={clsx(
              'min-h-[48px] px-4 py-3 rounded-xl font-semibold text-sm',
              'flex items-center justify-center gap-2 transition-all active:scale-[0.98]',
              copiedLink
                ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300'
                : 'bg-gray-800 hover:bg-gray-700 border border-gray-700 hover:border-gray-600 text-gray-200'
            )}
          >
            {copiedLink ? (
              <>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
                Link Copied!
              </>
            ) : (
              <>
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
                  <circle cx="18" cy="5" r="3" />
                  <circle cx="6" cy="12" r="3" />
                  <circle cx="18" cy="19" r="3" />
                  <line x1="8.59" x2="15.42" y1="13.51" y2="17.49" />
                  <line x1="15.41" x2="8.59" y1="6.51" y2="10.49" />
                </svg>
                Share Link
              </>
            )}
          </button>
        </div>

        {/* Cancel Button */}
        <button
          type="button"
          onClick={onCancel}
          className={clsx(
            'w-full min-h-[48px] px-4 py-3 rounded-xl text-sm font-semibold',
            'border border-rose-500/35 text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/60',
            'transition-colors active:scale-[0.98]'
          )}
        >
          Cancel
        </button>
      </div>
    </div>
  );
};
