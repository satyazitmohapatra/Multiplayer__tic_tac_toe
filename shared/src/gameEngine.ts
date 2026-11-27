// ─── Shared Game Engine ──────────────────────────────────────────────────────
// Pure, deterministic, framework-agnostic TypeScript module.
// Used identically by both Frontend (offline mode & optimistic UI)
// and Backend (authoritative online validation).

import {
  Board,
  CellValue,
  PlayerMark,
  WinResult,
  GameState,
  Scores,
} from './types';

// All possible winning lines on a 3×3 board (rows, columns, diagonals)
const WINNING_LINES: readonly number[][] = [
  [0, 1, 2], // top row
  [3, 4, 5], // middle row
  [6, 7, 8], // bottom row
  [0, 3, 6], // left column
  [1, 4, 7], // middle column
  [2, 5, 8], // right column
  [0, 4, 8], // main diagonal
  [2, 4, 6], // anti-diagonal
] as const;

/**
 * Creates a fresh, empty board (9 nulls).
 */
export function createEmptyBoard(): Board {
  return Array(9).fill(null) as Board;
}

/**
 * Creates a full initial game state ready for a new game or rematch.
 * Optionally accepts existing scores to carry forward.
 */
export function createInitialState(existingScores?: Scores): GameState {
  return {
    board: createEmptyBoard(),
    currentTurn: 'X',
    status: 'active',
    result: { winner: null, winningLine: null },
    scores: existingScores ?? { X: 0, O: 0, draws: 0 },
  };
}

/**
 * Validates whether a move is legal.
 *
 * @param board     Current board state
 * @param index     Cell index (0-8) the player wants to claim
 * @param currentTurn  Whose turn it is ('X' or 'O')
 * @returns `{ valid: true }` or `{ valid: false, reason: string }`
 */
export function validateMove(
  board: Board,
  index: number,
  currentTurn: PlayerMark
): { valid: true } | { valid: false; reason: string } {
  // Index bounds check
  if (!Number.isInteger(index) || index < 0 || index > 8) {
    return { valid: false, reason: 'Invalid cell index. Must be 0-8.' };
  }

  // Cell occupancy check
  if (board[index] !== null) {
    return { valid: false, reason: 'Cell is already occupied.' };
  }

  // Game already over check (via board analysis)
  const { winner } = checkWinner(board);
  if (winner !== null) {
    return { valid: false, reason: 'Game is already over.' };
  }

  return { valid: true };
}

/**
 * Checks the board for a winner or draw.
 *
 * @param board Current board state
 * @returns WinResult — winner ('X', 'O', 'DRAW', or null) + winning line indices
 */
export function checkWinner(board: Board): WinResult {
  // Check each winning line
  for (const line of WINNING_LINES) {
    const [a, b, c] = line;
    if (board[a] !== null && board[a] === board[b] && board[b] === board[c]) {
      return {
        winner: board[a] as PlayerMark,
        winningLine: [...line],
      };
    }
  }

  // Check for draw — all cells filled, no winner
  const isBoardFull = board.every((cell: CellValue) => cell !== null);
  if (isBoardFull) {
    return { winner: 'DRAW', winningLine: null };
  }

  // Game still in progress
  return { winner: null, winningLine: null };
}

/**
 * Applies a move to the board and returns the new game state.
 * This is a PURE function — does not mutate the input.
 *
 * @param state       Current game state
 * @param index       Cell index (0-8)
 * @returns Updated GameState, or null if the move is invalid
 */
export function applyMove(state: GameState, index: number): GameState | null {
  const validation = validateMove(state.board, index, state.currentTurn);
  if (!validation.valid) {
    return null;
  }

  // Create new board with the move applied (immutable)
  const newBoard: Board = [...state.board];
  newBoard[index] = state.currentTurn;

  // Check for winner/draw
  const result = checkWinner(newBoard);

  // Calculate next turn
  const nextTurn: PlayerMark = state.currentTurn === 'X' ? 'O' : 'X';

  // Update scores if game is over
  const newScores: Scores = { ...state.scores };
  let newStatus = state.status;

  if (result.winner !== null) {
    newStatus = 'finished';
    if (result.winner === 'DRAW') {
      newScores.draws += 1;
    } else {
      newScores[result.winner] += 1;
    }
  }

  return {
    board: newBoard,
    currentTurn: result.winner !== null ? state.currentTurn : nextTurn,
    status: newStatus,
    result,
    scores: newScores,
  };
}

/**
 * Utility: Returns the opponent mark.
 */
export function getOpponentMark(mark: PlayerMark): PlayerMark {
  return mark === 'X' ? 'O' : 'X';
}

// Re-export types for convenience
export type { Board, CellValue, PlayerMark, WinResult, GameState, Scores };
