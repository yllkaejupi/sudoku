import { gridToString, isSolved, parseGrid } from './board';
import { createGame, type GameState } from './game';
import { EMPTY, type BestTimes, type Difficulty, type Grid } from './types';

const GAME_KEY = 'sudoku:game';
const BEST_TIMES_KEY = 'sudoku:best-times';

/**
 * Bump this if the saved format ever changes. Old saves with a different
 * version are ignored instead of crashing the app.
 */
const SAVE_VERSION = 1;

/**
 * What actually goes into localStorage. Grids are stored as 81-character
 * strings (the same format as the tests) and notes as strings like "139",
 * which is much smaller than JSON arrays.
 *
 * Undo history isn't saved: it would make the save many times bigger, and
 * most games don't need undo after a reload.
 */
export interface SavedGame {
  version: number;
  difficulty: Difficulty;
  puzzle: string;
  solution: string;
  grid: string;
  notes: string[];
  elapsed: number;
  noteMode: boolean;
  /** Not present in older saves. */
  hintsUsed?: number;
  paused?: boolean;
}

export function toSavedGame(state: GameState): SavedGame {
  return {
    version: SAVE_VERSION,
    difficulty: state.puzzle.difficulty,
    puzzle: gridToString(state.puzzle.puzzle),
    solution: gridToString(state.puzzle.solution),
    grid: gridToString(state.grid),
    notes: state.notes.map((cellNotes) => cellNotes.join('')),
    elapsed: state.elapsed,
    noteMode: state.noteMode,
    hintsUsed: state.hintsUsed,
    paused: state.paused,
  };
}

// --- Reading data back safely ---------------------------------------------
// Anything read from storage could be broken, old, or edited by hand, so it's
// treated as `unknown` and every field is checked before it's trusted.

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isDifficulty(value: unknown): value is Difficulty {
  return value === 'easy' || value === 'medium' || value === 'hard';
}

function readGrid(value: unknown): Grid | null {
  if (typeof value !== 'string') return null;
  try {
    return parseGrid(value);
  } catch {
    return null;
  }
}

/** Rebuilds a game from saved data, or returns null if anything is wrong. */
export function fromSavedGame(data: unknown, bestTimes: BestTimes = {}): GameState | null {
  if (!isRecord(data) || data.version !== SAVE_VERSION) return null;

  const puzzle = readGrid(data.puzzle);
  const solution = readGrid(data.solution);
  const grid = readGrid(data.grid);
  if (puzzle === null || solution === null || grid === null) return null;
  if (!isDifficulty(data.difficulty)) return null;
  if (typeof data.elapsed !== 'number' || data.elapsed < 0) return null;

  // The clues must still be exactly where the puzzle put them.
  if (puzzle.some((value, i) => value !== EMPTY && grid[i] !== value)) return null;

  if (!Array.isArray(data.notes) || data.notes.length !== 81) return null;
  const notesData: unknown[] = data.notes;
  // Every cell's notes must be a string of digits 1-9 (possibly empty).
  if (!notesData.every((n): n is string => typeof n === 'string' && /^[1-9]*$/.test(n))) {
    return null;
  }

  return {
    ...createGame({ puzzle, solution, difficulty: data.difficulty }, bestTimes),
    grid,
    notes: notesData.map((n) => [...n].map(Number)),
    elapsed: Math.floor(data.elapsed),
    noteMode: data.noteMode === true,
    // A save from before hints existed has no hintsUsed: treat it as 0.
    hintsUsed:
      typeof data.hintsUsed === 'number' && data.hintsUsed >= 0 ? Math.floor(data.hintsUsed) : 0,
    won: isSolved(grid),
    // A game that was paused stays paused after a reload, so the clock
    // doesn't run while you're away. (Old saves: not paused.)
    paused: data.paused === true && !isSolved(grid),
  };
}

export function readBestTimes(data: unknown): BestTimes {
  const result: BestTimes = {};
  if (!isRecord(data)) return result;
  for (const difficulty of ['easy', 'medium', 'hard'] as const) {
    const time = data[difficulty];
    if (typeof time === 'number' && time >= 0) result[difficulty] = time;
  }
  return result;
}

// --- localStorage ----------------------------------------------------------
// localStorage can throw: in some private-browsing modes, when storage is
// full, or when the user has blocked it. Saving is a nice extra, so if it
// fails the game simply carries on without it.

function readJson(key: string): unknown {
  try {
    const text = localStorage.getItem(key);
    return text === null ? null : JSON.parse(text);
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore: the game still works, it just won't be saved.
  }
}

export function loadBestTimes(): BestTimes {
  return readBestTimes(readJson(BEST_TIMES_KEY));
}

/** The saved game, or null if there isn't a usable one. */
export function loadGame(): GameState | null {
  return fromSavedGame(readJson(GAME_KEY), loadBestTimes());
}

export function saveGame(state: GameState): void {
  writeJson(GAME_KEY, toSavedGame(state));
  writeJson(BEST_TIMES_KEY, state.bestTimes);
}