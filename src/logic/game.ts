import { colOf, indexOf, isSolved, PEERS, rowOf } from './board';
import { findHint, hintPlacement, type Hint } from './hint';
import { EMPTY, type BestTimes, type Grid, type Puzzle } from './types';

/** Pencil marks: for each of the 81 cells, the digits noted in it (sorted). */
export type Notes = number[][];

/** One saved moment in the game, used for undo / redo. */
interface Snapshot {
  grid: Grid;
  notes: Notes;
}

/** Everything the game needs to remember while you play. */
export interface GameState {
  puzzle: Puzzle;
  /** What's on the board right now: the clues plus the player's digits. */
  grid: Grid;
  notes: Notes;
  /** Index of the highlighted cell, or null if none is selected. */
  selected: number | null;
  /** When true, typing a digit adds or removes a pencil mark instead. */
  noteMode: boolean;
  won: boolean;
  /** Seconds spent on this puzzle so far. */
  elapsed: number;
  /** Fastest times, kept across games. */
  bestTimes: BestTimes;
  /** True if the game just won beat the previous best time. */
  newRecord: boolean;
  /** The hint on screen right now, or null. */
  hint: Hint | null;
  /** How many hints were used in this game. */
  hintsUsed: number;
  /** While paused, the clock stops and the board is hidden. */
  paused: boolean;
  /** Earlier snapshots, oldest first. Undo takes the last one. */
  past: Snapshot[];
  /** Snapshots that were undone, next one first. Redo takes the first one. */
  future: Snapshot[];
}

/** Every way the game state can change, with the data each action needs. */
export type GameAction =
  | { type: 'newGame'; puzzle: Puzzle }
  | { type: 'select'; index: number }
  | { type: 'move'; rowStep: number; colStep: number }
  | { type: 'enter'; digit: number }
  | { type: 'erase' }
  | { type: 'toggleNoteMode' }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'tick' }
  | { type: 'hint' }
  | { type: 'applyHint' }
  | { type: 'clearMistakes' }
  | { type: 'closeHint' }
  | { type: 'togglePause' };

export function createGame(puzzle: Puzzle, bestTimes: BestTimes = {}): GameState {
  return {
    puzzle,
    grid: [...puzzle.puzzle],
    notes: Array.from({ length: 81 }, () => []),
    selected: null,
    noteMode: false,
    won: false,
    elapsed: 0,
    bestTimes,
    newRecord: false,
    hint: null,
    hintsUsed: 0,
    paused: false,
    past: [],
    future: [],
  };
}

/** Clues from the original puzzle can't be changed. */
export function isGiven(state: GameState, index: number): boolean {
  return state.puzzle.puzzle[index] !== EMPTY;
}

// --- Small helpers -------------------------------------------------------

/** A copy of `items` with one position replaced. The original is untouched. */
function replaceAt<T>(items: readonly T[], index: number, value: T): T[] {
  const copy = [...items];
  copy[index] = value;
  return copy;
}

/** The selected cell's index, but only if the player is allowed to change it. */
function editableCell(state: GameState): number | null {
  const { selected } = state;
  if (selected === null || state.won || isGiven(state, selected)) return null;
  return selected;
}

/**
 * After placing `digit` in cell `index`, that digit can no longer go in any
 * cell of the same row, column or box, so remove it from their notes.
 * Cells whose notes don't change keep the very same array (no copying).
 */
function removeNoteFromPeers(notes: Notes, index: number, digit: number): Notes {
  const peers = PEERS[index];
  return notes.map((cellNotes, i) =>
    peers.includes(i) && cellNotes.includes(digit)
      ? cellNotes.filter((d) => d !== digit)
      : cellNotes,
  );
}

/**
 * If the grid has just been solved: mark the game as won and, if this was
 * the fastest solve for this difficulty, store the new best time.
 * Only games solved without hints can set a record.
 */
function checkWin(state: GameState): GameState {
  if (state.won || !isSolved(state.grid)) return state;
  const { difficulty } = state.puzzle;
  const best = state.bestTimes[difficulty];
  const newRecord = state.hintsUsed === 0 && (best === undefined || state.elapsed < best);
  return {
    ...state,
    won: true,
    newRecord,
    bestTimes: newRecord ? { ...state.bestTimes, [difficulty]: state.elapsed } : state.bestTimes,
  };
}

/**
 * Saves the move: the current grid and notes go onto `past`, and the new
 * ones become current. A fresh move also clears `future`, because you can't
 * redo something after going in a different direction.
 *
 * The snapshots are just references to arrays we never change, so keeping
 * a long history costs very little memory.
 */
function commit(state: GameState, grid: Grid, notes: Notes): GameState {
  return checkWin({
    ...state,
    grid,
    notes,
    hint: null, // any change to the board makes the old hint out of date
    past: [...state.past, { grid: state.grid, notes: state.notes }],
    future: [],
  });
}

/** Puts a real digit (or EMPTY) in a cell and tidies up the notes around it. */
function placeDigit(state: GameState, index: number, value: number): GameState {
  const grid = replaceAt(state.grid, index, value);
  let notes = replaceAt(state.notes, index, []); // a filled cell has no notes
  if (value !== EMPTY) notes = removeNoteFromPeers(notes, index, value);
  return commit(state, grid, notes);
}

// --- The reducer ---------------------------------------------------------

/**
 * Returns the next state for an action. It never changes `state` in place.
 *
 * It must stay pure (same input, same output, no randomness), which is why
 * `newGame` receives a finished puzzle instead of generating one here.
 */
export function gameReducer(state: GameState, action: GameAction): GameState {
  // While paused, the only things you can do are resume or start a new game.
  // Checking once here is simpler than adding a check to every case below.
  if (state.paused && action.type !== 'togglePause' && action.type !== 'newGame') {
    return state;
  }

  switch (action.type) {
    case 'newGame':
      // Keep the player's settings and records, reset everything else.
      return {
        ...createGame(action.puzzle, state.bestTimes),
        noteMode: state.noteMode,
      };

    case 'select':
      return { ...state, selected: action.index };

    case 'move': {
      if (state.selected === null) return { ...state, selected: 0 };
      // "+ 9) % 9" wraps around: moving left from column 0 lands on column 8.
      const row = (rowOf(state.selected) + action.rowStep + 9) % 9;
      const col = (colOf(state.selected) + action.colStep + 9) % 9;
      return { ...state, selected: indexOf(row, col) };
    }

    case 'toggleNoteMode':
      return { ...state, noteMode: !state.noteMode };

    case 'enter': {
      const index = editableCell(state);
      if (index === null) return state;
      const { digit } = action;

      if (state.noteMode) {
        if (state.grid[index] !== EMPTY) return state; // notes only go in empty cells
        const cellNotes = state.notes[index];
        const updated = cellNotes.includes(digit)
          ? cellNotes.filter((d) => d !== digit)
          : [...cellNotes, digit].sort((a, b) => a - b);
        return commit(state, state.grid, replaceAt(state.notes, index, updated));
      }

      // Typing the digit that's already there clears the cell.
      return placeDigit(state, index, state.grid[index] === digit ? EMPTY : digit);
    }

    case 'erase': {
      const index = editableCell(state);
      if (index === null) return state;
      // First press removes the digit; if there's no digit, it clears the notes.
      if (state.grid[index] !== EMPTY) {
        return commit(state, replaceAt(state.grid, index, EMPTY), state.notes);
      }
      if (state.notes[index].length > 0) {
        return commit(state, state.grid, replaceAt(state.notes, index, []));
      }
      return state; // nothing to erase, so don't add an empty step to the history
    }

    case 'undo': {
      const previous = state.past.at(-1); // last item, or undefined if empty
      if (previous === undefined || state.won) return state;
      return {
        ...state,
        ...previous, // puts back that snapshot's grid and notes
        hint: null,
        past: state.past.slice(0, -1),
        future: [{ grid: state.grid, notes: state.notes }, ...state.future],
      };
    }

    case 'redo': {
      const [next, ...rest] = state.future;
      if (next === undefined || state.won) return state;
      return checkWin({
        ...state,
        ...next,
        hint: null,
        past: [...state.past, { grid: state.grid, notes: state.notes }],
        future: rest,
      });
    }

    case 'tick':
      // One second passed. The clock stops once the puzzle is solved.
      return state.won ? state : { ...state, elapsed: state.elapsed + 1 };

    case 'hint': {
      // Finding a hint is pure too (same board, same hint), so it can live here.
      if (state.won || state.hint !== null) return state; // already showing one
      const hint = findHint(state.grid, state.puzzle.solution);
      if (hint === null) return state;
      const target = hintPlacement(hint);
      return {
        ...state,
        hint,
        hintsUsed: state.hintsUsed + 1,
        selected: target?.index ?? state.selected, // jump to the hinted cell
      };
    }

    case 'applyHint': {
      const target = state.hint === null ? null : hintPlacement(state.hint);
      if (target === null || state.won) return state;
      return placeDigit(state, target.index, target.digit);
    }

    case 'clearMistakes': {
      if (state.hint?.kind !== 'mistakes') return state;
      let grid = state.grid;
      for (const index of state.hint.cells) grid = replaceAt(grid, index, EMPTY);
      return commit(state, grid, state.notes);
    }

    case 'closeHint':
      return { ...state, hint: null };

    case 'togglePause':
      if (state.won) return state; // nothing to pause once it's solved
      return { ...state, paused: !state.paused };
  }
}