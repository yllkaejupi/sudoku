import { describe, expect, it } from 'vitest';
import { indexOf, parseGrid } from './board';
import { createGame, gameReducer, type GameAction, type GameState } from './game';
import { generatePuzzle } from './generator';
import { findHint, hintPlacement } from './hint';
import { createRng } from './random';
import { fromSavedGame, toSavedGame } from './storage';
import {
  applyStep,
  computeCandidates,
  findNextStep,
  TECHNIQUES,
  type TechniqueId,
} from './techniques';
import { EMPTY, type Grid, type Puzzle } from './types';

const puzzle: Puzzle = {
  puzzle: parseGrid(
    '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79',
  ),
  solution: parseGrid(
    '534678912672195348198342567859761423426853791713924856961537284287419635345286179',
  ),
  difficulty: 'easy',
};

function run(state: GameState, ...actions: GameAction[]): GameState {
  return actions.reduce(gameReducer, state);
}

describe('techniques', () => {
  /**
   * The most important test: run the human-style solver on many generated
   * puzzles and check that it NEVER places a wrong digit or rules out the
   * right one. If any technique had a bug, this would catch it.
   */
  it('only ever makes correct moves, and uses the techniques', () => {
    const rng = createRng(2024);
    const used = new Set<TechniqueId>();

    for (let n = 0; n < 30; n++) {
      const { puzzle: start, solution } = generatePuzzle(n % 2 ? 'hard' : 'medium', rng);
      let grid: Grid = start;
      let candidates = computeCandidates(start);

      for (;;) {
        const step = findNextStep(grid, candidates);
        if (step === null) break;
        used.add(step.technique);

        if (step.placement) {
          expect(step.placement.digit).toBe(solution[step.placement.index]);
        }
        for (const { index, digit } of step.eliminations) {
          expect(digit === solution[index]).toBe(false);
        }
        ({ grid, candidates } = applyStep(grid, candidates, step));
      }
      // Whatever got filled in must match the solution.
      expect(grid.every((v, i) => v === EMPTY || v === solution[i])).toBe(true);
    }

    // Naked triples are rare in random puzzles, so they get their own test below.
    for (const technique of TECHNIQUES) {
      if (technique.id !== 'nakedTriple') expect(used.has(technique.id)).toBe(true);
    }
  }, 30_000); // generating 30 rated puzzles takes a few seconds, more than the default 5s limit

  it('finds a naked triple', () => {
    // A made-up position: the first three cells can only be 1, 2 or 3
    // between them; every other cell could still be anything.
    const grid: Grid = new Array(81).fill(EMPTY);
    const candidates = grid.map(() => [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    candidates[0] = [1, 2];
    candidates[1] = [2, 3];
    candidates[2] = [1, 3];

    const nakedTriple = TECHNIQUES.find((t) => t.id === 'nakedTriple')!;
    const step = nakedTriple.find(grid, candidates);
    expect(step?.highlights).toEqual([0, 1, 2]);
    // Only 1, 2 and 3 are removed, and never from the three cells themselves.
    expect(step!.eliminations.length > 0).toBe(true);
    for (const { index, digit } of step!.eliminations) {
      expect([1, 2, 3].includes(digit)).toBe(true);
      expect([0, 1, 2].includes(index)).toBe(false);
    }
  });

  it('finds the easy first move on a known puzzle', () => {
    const step = findNextStep(puzzle.puzzle, computeCandidates(puzzle.puzzle));
    expect(step?.technique).toBe('hiddenSingle');
    expect(step?.placement?.digit).toBe(puzzle.solution[step!.placement!.index]);
  });
});

describe('hints', () => {
  it('points out wrong digits before anything else', () => {
    const grid = [...puzzle.puzzle];
    grid[indexOf(0, 2)] = 1; // the right answer is 4
    expect(findHint(grid, puzzle.solution)).toEqual({ kind: 'mistakes', cells: [indexOf(0, 2)] });
  });

  it('ends with a step that places a correct digit', () => {
    const hint = findHint(puzzle.puzzle, puzzle.solution)!;
    expect(hint.kind).toBe('steps');
    const target = hintPlacement(hint)!;
    expect(target.digit).toBe(puzzle.solution[target.index]);
  });

  it('has nothing to say about a solved board', () => {
    expect(findHint(puzzle.solution, puzzle.solution)).toBeNull();
  });

  it('can be shown, filled in, and counted', () => {
    let state = run(createGame(puzzle), { type: 'hint' });
    const target = hintPlacement(state.hint!)!;
    expect(state.selected).toBe(target.index);
    expect(state.hintsUsed).toBe(1);

    state = run(state, { type: 'hint' }); // pressing again while shown: no change
    expect(state.hintsUsed).toBe(1);

    state = run(state, { type: 'applyHint' });
    expect(state.grid[target.index]).toBe(target.digit);
    expect(state.hint).toBeNull();
  });

  it('can clear the mistakes it found', () => {
    let state = run(
      createGame(puzzle),
      { type: 'select', index: indexOf(0, 2) },
      { type: 'enter', digit: 1 },
      { type: 'hint' },
      { type: 'clearMistakes' },
    );
    expect(state.grid[indexOf(0, 2)]).toBe(EMPTY);
    state = run(state, { type: 'undo' });
    expect(state.grid[indexOf(0, 2)]).toBe(1); // and it can be undone
  });

  it('does not let a game with hints set a record', () => {
    let state = run(createGame(puzzle), { type: 'hint' }, { type: 'closeHint' });
    puzzle.solution.forEach((digit, i) => {
      if (puzzle.puzzle[i] === EMPTY) {
        state = run(state, { type: 'select', index: i }, { type: 'enter', digit });
      }
    });
    expect(state.won).toBe(true);
    expect(state.newRecord).toBe(false);
    expect(state.bestTimes).toEqual({});
  });

  it('saves the hint count, and loads old saves without one', () => {
    const state = run(createGame(puzzle), { type: 'hint' });
    const saved = toSavedGame(state);
    expect(fromSavedGame(saved)!.hintsUsed).toBe(1);

    const oldSave: Record<string, unknown> = { ...saved };
    delete oldSave.hintsUsed; // what a save from step 4 looks like
    expect(fromSavedGame(oldSave)!.hintsUsed).toBe(0);
  });
});
