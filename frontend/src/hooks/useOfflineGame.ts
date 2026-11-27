import { useCallback, useState } from 'react';
import {
  applyMove,
  createInitialState,
  type GameState,
} from '@tictactoe/shared';

export interface UseOfflineGameReturn {
  gameState: GameState;
  makeMove: (index: number) => boolean;
  resetGame: () => void;
  newGame: () => void;
}

/**
 * Custom hook for local pass-and-play Tic-Tac-Toe using the shared deterministic game engine.
 */
export function useOfflineGame(): UseOfflineGameReturn {
  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialState()
  );

  const makeMove = useCallback((index: number): boolean => {
    let moveApplied = false;

    setGameState((prev) => {
      if (prev.status !== 'active') {
        return prev;
      }
      const nextState = applyMove(prev, index);
      if (!nextState) {
        return prev;
      }
      moveApplied = true;
      return nextState;
    });

    return moveApplied;
  }, []);

  /**
   * Starts a new round with a fresh board while preserving cumulative scores.
   */
  const newGame = useCallback(() => {
    setGameState((prev) => createInitialState({ ...prev.scores }));
  }, []);

  /**
   * Resets board, turn, and all scores back to initial zeroed state.
   */
  const resetGame = useCallback(() => {
    setGameState(createInitialState());
  }, []);

  return {
    gameState,
    makeMove,
    resetGame,
    newGame,
  };
}
