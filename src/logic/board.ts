import { EMPTY, type Grid } from './types';

export const CELL_COUNT = 81;

// --- Converting between a flat index and row / column / box ---------------

export const rowOf = (index: number): number => Math.floor(index / 9);
export const colOf = (index: number): number => index % 9;
/** Boxes are numbered 0-8, left to right, top to bottom. */
export const boxOf = (index: number): number =>
  Math.floor(rowOf(index) / 3) * 3 + Math.floor(colOf(index) / 3);
export const indexOf = (row: number, col: number): number => row * 9 + col;

/**
 * PEERS[i] lists the 20 other cells that share a row, column or box with cell i.
 * We work this out once when the module loads, so every check afterwards is
 * just "look at these 20 cells" instead of three separate loops.
 */
export const PEERS: readonly (readonly number[])[] = Array.from(
  { length: CELL_COUNT },
  (_, i) => {
    const peers: number[] = [];
    for (let j = 0; j < CELL_COUNT; j++) {
      if (j === i) continue;
      if (rowOf(j) === rowOf(i) || colOf(j) === colOf(i) || boxOf(j) === boxOf(i)) {
        peers.push(j);
      }
    }
    return peers;
  },
);

// --- Basic checks --------------------------------------------------------

export function createEmptyGrid(): Grid {
  return new Array<number>(CELL_COUNT).fill(EMPTY);
}

/** True if `digit` doesn't already appear in the cell's row, column or box. */
export function canPlace(grid: Grid, index: number, digit: number): boolean {
  return PEERS[index].every((peer) => grid[peer] !== digit);
}

/** The digits that could legally go in an empty cell right now. */
export function getCandidates(grid: Grid, index: number): number[] {
  if (grid[index] !== EMPTY) return [];
  const candidates: number[] = [];
  for (let digit = 1; digit <= 9; digit++) {
    if (canPlace(grid, index, digit)) candidates.push(digit);
  }
  return candidates;
}

/**
 * Every filled cell that clashes with another cell (same digit in the same
 * row, column OR box). Both cells of a clash are included, and the result is
 * worked out fresh from the whole grid, so removing a digit also clears the
 * highlight on the cell it was clashing with.
 */
export function findConflicts(grid: Grid): Set<number> {
  const conflicts = new Set<number>();
  for (let i = 0; i < CELL_COUNT; i++) {
    const value = grid[i];
    if (value === EMPTY) continue;
    if (PEERS[i].some((peer) => grid[peer] === value)) conflicts.add(i);
  }
  return conflicts;
}

export const isFilled = (grid: Grid): boolean => grid.every((v) => v !== EMPTY);

/** Solved = every cell filled AND no clashes. (The old version skipped the first part.) */
export const isSolved = (grid: Grid): boolean =>
  isFilled(grid) && findConflicts(grid).size === 0;

// --- Text format ---------------------------------------------------------
// A common way to write a puzzle: 81 characters, "." or "0" for empty cells.
// Handy for tests, sharing puzzles in a URL, or saving to localStorage.

export function parseGrid(text: string): Grid {
  const chars = text.replace(/\s/g, '');
  if (chars.length !== CELL_COUNT) {
    throw new Error(`Expected 81 cells, got ${chars.length}`);
  }
  return [...chars].map((ch) => {
    if (ch === '.' || ch === '0') return EMPTY;
    const digit = Number(ch);
    if (!Number.isInteger(digit) || digit < 1 || digit > 9) {
      throw new Error(`Invalid character "${ch}"`);
    }
    return digit;
  });
}

export function gridToString(grid: Grid): string {
  return grid.map((v) => (v === EMPTY ? '.' : String(v))).join('');
}
