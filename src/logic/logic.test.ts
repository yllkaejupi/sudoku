import { describe, expect, it } from 'vitest';
import {
  findConflicts,
  getCandidates,
  gridToString,
  indexOf,
  isSolved,
  parseGrid,
  PEERS,
} from './board';
import { DIFFICULTY_LEVEL, generatePuzzle } from './generator';
import { createRng } from './random';
import { countSolutions, solve } from './solver';
import { ratePuzzle } from './techniques';
import { EMPTY } from './types';

// The example puzzle from Wikipedia's Sudoku article, and its solution.
const PUZZLE =
  '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';
const SOLUTION =
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179';

describe('board', () => {
  it('gives every cell exactly 20 peers', () => {
    expect(PEERS.every((p) => p.length === 20)).toBe(true);
  });

  it('parses and prints the text format', () => {
    expect(gridToString(parseGrid(PUZZLE))).toBe(PUZZLE);
    expect(() => parseGrid('123')).toThrow();
  });

  it('finds clashes in boxes, not just rows and columns', () => {
    const grid = parseGrid('.'.repeat(81));
    grid[indexOf(0, 0)] = 5;
    grid[indexOf(1, 1)] = 5; // same box, different row and column
    expect(findConflicts(grid)).toEqual(new Set([indexOf(0, 0), indexOf(1, 1)]));
  });

  it('lists candidates for an empty cell', () => {
    const grid = parseGrid(PUZZLE);
    // Row 0 has 5,3,7; column 2 has 8; the top-left box has 5,3,6,9,8.
    // That rules out 3,5,6,7,8,9 and leaves 1, 2 and 4.
    expect(getCandidates(grid, indexOf(0, 2))).toEqual([1, 2, 4]);
  });

  it('only counts a full, clash-free grid as solved', () => {
    expect(isSolved(parseGrid(SOLUTION))).toBe(true);
    expect(isSolved(parseGrid(PUZZLE))).toBe(false);
  });
});

describe('solver', () => {
  it('solves a known puzzle', () => {
    const result = solve(parseGrid(PUZZLE));
    expect(result).not.toBeNull();
    expect(gridToString(result!)).toBe(SOLUTION);
  });

  it('does not change the grid it was given', () => {
    const grid = parseGrid(PUZZLE);
    solve(grid);
    expect(gridToString(grid)).toBe(PUZZLE);
  });

  it('returns null for a grid that already breaks the rules', () => {
    const broken = parseGrid(PUZZLE);
    broken[2] = 5; // a second 5 in the top row
    expect(solve(broken)).toBeNull();
  });

  it('tells one solution apart from several', () => {
    expect(countSolutions(parseGrid(PUZZLE))).toBe(1);
    expect(countSolutions(parseGrid('.'.repeat(81)))).toBe(2); // stops at the limit
  });
});

describe('generator', () => {
  it('makes puzzles with exactly one solution, matching the stored solution', () => {
    const rng = createRng(42); // same seed = same puzzles every test run
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const { puzzle, solution } = generatePuzzle(difficulty, rng);
      expect(isSolved(solution)).toBe(true);
      expect(countSolutions(puzzle)).toBe(1);
      expect(gridToString(solve(puzzle)!)).toBe(gridToString(solution));
      // Every clue in the puzzle must agree with the solution.
      expect(puzzle.every((v, i) => v === EMPTY || v === solution[i])).toBe(true);
    }
  });

  it('makes puzzles that need exactly the techniques of their difficulty', () => {
    const rng = createRng(7);
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      for (let n = 0; n < 5; n++) {
        const rating = ratePuzzle(generatePuzzle(difficulty, rng).puzzle);
        expect(rating.solved).toBe(true); // solvable by logic, no guessing
        expect(rating.level).toBe(DIFFICULTY_LEVEL[difficulty]);
      }
    }
  }, 30_000); // extra time: this generates 15 rated puzzles

  it('keeps easy puzzles relaxed', () => {
    const { puzzle } = generatePuzzle('easy', createRng(7));
    const clues = puzzle.filter((v) => v !== EMPTY).length;
    expect(clues >= 36).toBe(true);
  });

  it('is repeatable with the same seed', () => {
    const a = generatePuzzle('medium', createRng(123));
    const b = generatePuzzle('medium', createRng(123));
    expect(gridToString(a.puzzle)).toBe(gridToString(b.puzzle));
  });
});
