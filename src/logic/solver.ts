import { CELL_COUNT, findConflicts, getCandidates } from './board';
import { shuffle, type Rng } from './random';
import { EMPTY, type Grid } from './types';

interface BestCell {
  index: number;
  candidates: number[];
}

/**
 * Picks the empty cell with the FEWEST possible digits.
 * Your old Java solver always went left-to-right. Choosing the most
 * constrained cell first (called "minimum remaining values") means far fewer
 * wrong guesses, which matters because the generator calls the solver ~60 times.
 * Returns null when there are no empty cells left.
 */
function findBestCell(grid: Grid): BestCell | null {
  let best: BestCell | null = null;
  for (let i = 0; i < CELL_COUNT; i++) {
    if (grid[i] !== EMPTY) continue;
    const candidates = getCandidates(grid, i);
    if (best === null || candidates.length < best.candidates.length) {
      best = { index: i, candidates };
      // 0 = dead end, 1 = forced move. Nothing can beat either, so stop looking.
      if (candidates.length <= 1) break;
    }
  }
  return best;
}

/**
 * Solves the grid with backtracking and returns the solution, or null if it
 * has none. Pass an `rng` to try digits in random order (used to build a
 * random full grid from an empty one).
 */
export function solve(grid: Grid, rng?: Rng): Grid | null {
  if (findConflicts(grid).size > 0) return null; // broken from the start
  const work = [...grid]; // never change the caller's array

  function search(): boolean {
    const cell = findBestCell(work);
    if (cell === null) return true; // no empty cells: solved
    const digits = rng ? shuffle(cell.candidates, rng) : cell.candidates;
    for (const digit of digits) {
      work[cell.index] = digit;
      if (search()) return true;
    }
    work[cell.index] = EMPTY; // undo before going back up
    return false;
  }

  return search() ? work : null;
}

/**
 * Counts solutions, but stops as soon as it reaches `limit`.
 * The generator only needs to know "exactly one, or more than one?", so it
 * uses limit = 2 and doesn't waste time finding every possible solution.
 */
export function countSolutions(grid: Grid, limit = 2): number {
  if (findConflicts(grid).size > 0) return 0;
  const work = [...grid];
  let count = 0;

  function search(): void {
    const cell = findBestCell(work);
    if (cell === null) {
      count++;
      return;
    }
    for (const digit of cell.candidates) {
      work[cell.index] = digit;
      search();
      if (count >= limit) break;
    }
    work[cell.index] = EMPTY;
  }

  search();
  return count;
}

export const hasUniqueSolution = (grid: Grid): boolean => countSolutions(grid, 2) === 1;
