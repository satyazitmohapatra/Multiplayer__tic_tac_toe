// ─── Shared Types for Multiplayer Tic-Tac-Toe ───────────────────────────────

export type CellValue = 'X' | 'O' | null;
export type Board = CellValue[];
export type PlayerMark = 'X' | 'O';
export type GameResult = PlayerMark | 'DRAW' | null;
export type GameStatus = 'waiting' | 'active' | 'finished';

// ─── Game State ──────────────────────────────────────────────────────────────

export interface WinResult {
  winner: GameResult;
  winningLine: number[] | null;
}

export interface Scores {
  X: number;
  O: number;
  draws: number;
}

export interface GameState {
  board: Board;
  currentTurn: PlayerMark;
  status: GameStatus;
  result: WinResult;
  scores: Scores;
}

// ─── Room (Redis-persisted ephemeral structure) ──────────────────────────────

export interface RoomPlayers {
  X: string | null;   // socket ID
  O: string | null;   // socket ID
}

export interface Room {
  roomCode: string;
  board: Board;
  currentTurn: PlayerMark;
  status: GameStatus;
  result: WinResult;
  players: RoomPlayers;
  scores: Scores;
  createdAt: number;         // Unix timestamp (ms)
  lastActivityAt: number;    // Unix timestamp (ms)
  rematchRequests: string[]; // socket IDs that requested rematch
}

// ─── Socket.IO Event Payloads ────────────────────────────────────────────────

// Client → Server
export interface CreateRoomPayload {}

export interface JoinRoomPayload {
  roomCode: string;
}

export interface MakeMovePayload {
  roomCode: string;
  index: number;
}

export interface RematchRequestPayload {
  roomCode: string;
}

export interface LeaveRoomPayload {
  roomCode: string;
}

// Server → Client
export interface RoomCreatedPayload {
  roomCode: string;
  mark: PlayerMark;
}

export interface RoomJoinedPayload {
  roomCode: string;
  mark: PlayerMark;
}

export interface GameStartPayload {
  roomCode: string;
  board: Board;
  currentTurn: PlayerMark;
  players: RoomPlayers;
  scores: Scores;
}

export interface GameStateUpdatePayload {
  board: Board;
  currentTurn: PlayerMark;
  status: GameStatus;
  result: WinResult;
  scores: Scores;
}

export interface OpponentLeftPayload {
  message: string;
}

export interface RematchStartedPayload {
  board: Board;
  currentTurn: PlayerMark;
  scores: Scores;
}

export interface RematchRequestedPayload {
  requestedBy: PlayerMark;
}

export interface ErrorPayload {
  message: string;
  code?: string;
}

// ─── Socket.IO Event Maps ────────────────────────────────────────────────────

export interface ClientToServerEvents {
  create_room: (payload: CreateRoomPayload, callback: (response: RoomCreatedPayload | ErrorPayload) => void) => void;
  join_room: (payload: JoinRoomPayload, callback: (response: RoomJoinedPayload | ErrorPayload) => void) => void;
  make_move: (payload: MakeMovePayload) => void;
  request_rematch: (payload: RematchRequestPayload) => void;
  leave_room: (payload: LeaveRoomPayload) => void;
}

export interface ServerToClientEvents {
  game_start: (payload: GameStartPayload) => void;
  game_state_update: (payload: GameStateUpdatePayload) => void;
  opponent_left: (payload: OpponentLeftPayload) => void;
  rematch_started: (payload: RematchStartedPayload) => void;
  rematch_requested: (payload: RematchRequestedPayload) => void;
  error: (payload: ErrorPayload) => void;
}
