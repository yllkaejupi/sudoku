import { CELL_COUNT, createEmptyGrid } from './board';
import { shuffle, type Rng } from './random';
import { solve } from './solver';
import { ratePuzzle } from './techniques';
import { EMPTY, type Difficulty, type Grid, type Puzzle } from './types';

/**
 * Difficulty now means "the hardest technique you'll need":
 *  - easy:   level 1, singles only
 *  - medium: level 2, adds pointing and box/line reduction
 *  - hard:   level 3, adds pairs and triples
 * Every puzzle can be solved by logic alone, with no guessing.
 */
export const DIFFICULTY_LEVEL: Record<Difficulty, number> = {
  easy: 1,
  medium: 2,
  hard: 3,
};

/**
 * Stop removing clues at this many. Easy keeps more so it stays relaxed,
 * and medium keeps a few more than hard. Hard has no limit.
 */
const MIN_CLUES: Record<Difficulty, number> = {
  easy: 36,
  medium: 26,
  hard: 0,
};

/** How many puzzles to try before settling for a slightly easier one. */
const MAX_ATTEMPTS = 50;

/** A random, completely filled, valid grid. */
export function generateSolvedGrid(rng: Rng = Math.random): Grid {
  const solution = solve(createEmptyGrid(), rng);
  // An empty grid can always be filled, so this can't happen. TypeScript
  // doesn't know that, though, so we check to get a plain Grid type.
  if (solution === null) throw new Error('Could not fill an empty grid');
  return solution;
}

/**
 * Removes clues from a full grid, one random cell at a time. A clue stays
 * removed only if the puzzle can still be solved using techniques up to
 * `maxLevel`. That also guarantees exactly one solution, because the
 * techniques never guess.
 */
function carvePuzzle(solution: Grid, maxLevel: number, minClues: number, rng: Rng): Grid {
  const puzzle = [...solution];
  let clues = CELL_COUNT;

  for (const index of shuffle(Array.from({ length: CELL_COUNT }, (_, i) => i), rng)) {
    if (clues <= minClues) break;
    const removed = puzzle[index];
    puzzle[index] = EMPTY;
    if (ratePuzzle(puzzle, maxLevel).solved) {
      clues--;
    } else {
      puzzle[index] = removed; // too hard (or ambiguous) without it: put it back
    }
  }
  return puzzle;
}

/**
 * Makes a puzzle whose hardest required technique matches the difficulty.
 *
 * carvePuzzle makes sure a puzzle is never HARDER than asked. But it can
 * come out easier (a "medium" attempt might only need singles), so we keep
 * trying until the level matches exactly. If that somehow takes too long,
 * we return the last attempt, which is still valid, just a bit easier.
 */
export function generatePuzzle(difficulty: Difficulty, rng: Rng = Math.random): Puzzle {
  const level = DIFFICULTY_LEVEL[difficulty];

  const attempt = (): Puzzle => {
    const solution = generateSolvedGrid(rng);
    return { puzzle: carvePuzzle(solution, level, MIN_CLUES[difficulty], rng), solution, difficulty };
  };

  let result = attempt();
  for (let tries = 1; tries < MAX_ATTEMPTS; tries++) {
    if (ratePuzzle(result.puzzle, level).level === level) break;
    result = attempt();
  }
  return result;
}
