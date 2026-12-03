import { CELL_COUNT, createEmptyGrid } from './board';
import { shuffle, type Rng } from './random';
import { countSolutions, solve } from './solver';
import { EMPTY, type Difficulty, type Grid, type Puzzle } from './types';

/**
 * How many filled cells (clues) to aim for. One function with a setting
 * replaces the old EasySudoku / MediumSudoku / HardSudoku classes, which were
 * identical apart from one number.
 *
 * This is a first version: fewer clues is only a rough guide to difficulty.
 * Later we'll rate puzzles by the solving techniques they need instead.
 */
export const TARGET_CLUES: Record<Difficulty, number> = {
  easy: 40,
  medium: 32,
  hard: 26,
};

/** A random, completely filled, valid grid. */
export function generateSolvedGrid(rng: Rng = Math.random): Grid {
  const solution = solve(createEmptyGrid(), rng);
  // An empty grid can always be filled, so this can't happen. TypeScript
  // doesn't know that, though, so we check to get a plain Grid type.
  if (solution === null) throw new Error('Could not fill an empty grid');
  return solution;
}

/**
 * Makes a puzzle that has EXACTLY ONE solution.
 *
 * 1. Start from a full random grid.
 * 2. Visit the cells in random order and try emptying each one.
 * 3. If the puzzle now has more than one solution, put the digit back.
 * 4. Stop once we reach the target number of clues.
 *
 * For "hard", there may be no more cells that can be removed before reaching
 * 26 clues. Then the puzzle just keeps a few more, and is still valid.
 */
export function generatePuzzle(difficulty: Difficulty, rng: Rng = Math.random): Puzzle {
  const solution = generateSolvedGrid(rng);
  const puzzle = [...solution];
  const target = TARGET_CLUES[difficulty];
  let clues = CELL_COUNT;

  const cellOrder = shuffle(Array.from({ length: CELL_COUNT }, (_, i) => i), rng);

  for (const index of cellOrder) {
    if (clues <= target) break;
    const removed = puzzle[index];
    puzzle[index] = EMPTY;
    if (countSolutions(puzzle, 2) === 1) {
      clues--;
    } else {
      puzzle[index] = removed; // removing it made the answer ambiguous
    }
  }

  return { puzzle, solution, difficulty };
}
