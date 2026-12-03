import { colOf, indexOf, isSolved, rowOf } from './board';
import { EMPTY, type Grid, type Puzzle } from './types';

/** Everything the game needs to remember while you play. */
export interface GameState {
  puzzle: Puzzle;
  /** What's on the board right now: the clues plus the player's digits. */
  grid: Grid;
  /** Index of the highlighted cell, or null if none is selected. */
  selected: number | null;
  won: boolean;
}

/**
 * Every way the game state can change. Each action is an object with a
 * `type`, plus any extra data that type needs. Because `type` is different
 * for each one, TypeScript knows that inside `case 'enter'` the action has
 * a `digit`, but inside `case 'erase'` it doesn't. This is called a
 * "discriminated union".
 */
export type GameAction =
  | { type: 'newGame'; puzzle: Puzzle }
  | { type: 'select'; index: number }
  | { type: 'move'; rowStep: number; colStep: number }
  | { type: 'enter'; digit: number }
  | { type: 'erase' };

export function createGame(puzzle: Puzzle): GameState {
  return { puzzle, grid: [...puzzle.puzzle], selected: null, won: false };
}

/** Clues from the original puzzle can't be changed. */
export function isGiven(state: GameState, index: number): boolean {
  return state.puzzle.puzzle[index] !== EMPTY;
}

/** Puts `value` in the selected cell, if that's allowed. */
function setSelectedCell(state: GameState, value: number): GameState {
  const { selected } = state;
  if (selected === null || state.won || isGiven(state, selected)) return state;

  const grid = [...state.grid]; // a NEW array, never change the old one
  grid[selected] = value;
  return { ...state, grid, won: isSolved(grid) };
}

/**
 * The reducer: takes the current state and an action, and returns the next
 * state. It never changes `state` itself, it always builds a new object.
 * That's how React notices something changed and redraws the screen.
 *
 * It must also be "pure": same input, same output, no randomness. That's
 * why `newGame` receives a finished puzzle instead of generating one here.
 */
export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'newGame':
      return createGame(action.puzzle);

    case 'select':
      return { ...state, selected: action.index };

    case 'move': {
      if (state.selected === null) return { ...state, selected: 0 };
      // "+ 9) % 9" wraps around: moving left from column 0 lands on column 8.
      const row = (rowOf(state.selected) + action.rowStep + 9) % 9;
      const col = (colOf(state.selected) + action.colStep + 9) % 9;
      return { ...state, selected: indexOf(row, col) };
    }

    case 'enter': {
      // Typing the digit that's already there clears the cell.
      const current = state.selected === null ? EMPTY : state.grid[state.selected];
      return setSelectedCell(state, current === action.digit ? EMPTY : action.digit);
    }

    case 'erase':
      return setSelectedCell(state, EMPTY);
  }
}
