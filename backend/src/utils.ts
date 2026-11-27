import { PlayerMark, RoomPlayers } from '../../shared/src';

const ROOM_CODE_REGEX = /^[A-Z0-9]{6}$/;

/**
 * Normalizes a user-supplied room code by trimming whitespace,
 * converting to uppercase, and stripping non-alphanumeric characters.
 */
export function sanitizeRoomCode(input: string): string {
  if (typeof input !== 'string') {
    return '';
  }

  return input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

/**
 * Validates that a room code consists of exactly 6 uppercase
 * alphanumeric characters (A-Z, 0-9).
 */
export function isValidRoomCode(code: string): boolean {
  if (typeof code !== 'string') {
    return false;
  }

  return ROOM_CODE_REGEX.test(code);
}

/**
 * Resolves the PlayerMark ('X' or 'O') associated with a socket ID in a room,
 * or null if the socket is not a player in that room.
 */
export function getPlayerMark(
  players: RoomPlayers,
  socketId: string
): PlayerMark | null {
  if (players.X === socketId) {
    return 'X';
  }
  if (players.O === socketId) {
    return 'O';
  }
  return null;
}
