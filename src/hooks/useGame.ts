import { useEffect, useReducer } from 'react';
import { createGame, gameReducer, type GameState } from '../logic/game';
import { generatePuzzle } from '../logic/generator';
import { loadBestTimes, loadGame, saveGame } from '../logic/storage';

/** The first state: the saved game if there is one, otherwise a new easy puzzle. */
function initGame(): GameState {
  return loadGame() ?? createGame(generatePuzzle('easy'), loadBestTimes());
}

/**
 * A custom hook: a normal function whose name starts with "use", which can
 * call other hooks. It bundles the game state together with the two things
 * that connect it to the outside world (the clock and localStorage), so
 * App.tsx doesn't have to know how either works.
 */
export function useGame() {
  const [state, dispatch] = useReducer(gameReducer, undefined, initGame);

  // The clock. Effects are for syncing with things outside React; here, the
  // browser's timer. A new interval starts whenever `state.won` changes, and
  // the cleanup function stops the old one.
  useEffect(() => {
    if (state.won) return; // no clock once solved
    const id = setInterval(() => {
      // Only count time while the tab is actually visible.
      if (document.visibilityState === 'visible') dispatch({ type: 'tick' });
    }, 1000);
    return () => clearInterval(id);
  }, [state.won]);

  // Save after every change. The reducer creates a new state object on every
  // change, so [state] means "run this whenever anything changed".
  useEffect(() => {
    saveGame(state);
  }, [state]);

  // "as const" makes this a fixed pair [state, dispatch] instead of a loose
  // array, so destructuring it gives each item its proper type.
  return [state, dispatch] as const;
}
