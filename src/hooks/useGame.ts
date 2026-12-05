import { useEffect, useReducer } from 'react';
import { createGame, gameReducer, type GameState } from '../logic/game';
import { generatePuzzle } from '../logic/generator';
import { loadBestTimes, loadGame, saveGame } from '../logic/storage';

/** The first state: the saved game if there is one, otherwise a new easy puzzle. */
function initGame(): GameState {
  return loadGame() ?? createGame(generatePuzzle('easy'), loadBestTimes());
}

/** Game state, plus the clock and saving to localStorage. */
export function useGame() {
  const [state, dispatch] = useReducer(gameReducer, undefined, initGame);

  // The clock. Restarts whenever `won` changes; the cleanup stops the old interval.
  useEffect(() => {
    if (state.won) return; // no clock once solved
    const id = setInterval(() => {
      // Only count time while the tab is actually visible.
      if (document.visibilityState === 'visible') dispatch({ type: 'tick' });
    }, 1000);
    return () => clearInterval(id);
  }, [state.won]);

  // Save after every change (every change produces a new state object).
  useEffect(() => {
    saveGame(state);
  }, [state]);

  // `as const` keeps each item's type when the pair is destructured.
  return [state, dispatch] as const;
}