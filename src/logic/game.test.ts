import { describe, expect, it } from 'vitest';
import { indexOf, parseGrid } from './board';
import { createGame, gameReducer, type GameState } from './game';
import type { Puzzle } from './types';

const PUZZLE_TEXT =
  '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';
const SOLUTION_TEXT =
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179';

const puzzle: Puzzle = {
  puzzle: parseGrid(PUZZLE_TEXT),
  solution: parseGrid(SOLUTION_TEXT),
  difficulty: 'easy',
};

/** Helper: select a cell and type a digit in it. */
function play(state: GameState, index: number, digit: number): GameState {
  state = gameReducer(state, { type: 'select', index });
  return gameReducer(state, { type: 'enter', digit });
}

describe('gameReducer', () => {
  it('fills an empty cell and leaves the old state untouched', () => {
    const start = createGame(puzzle);
    const next = play(start, indexOf(0, 2), 4);
    expect(next.grid[indexOf(0, 2)]).toBe(4);
    expect(start.grid[indexOf(0, 2)]).toBe(0);
  });

  it('refuses to change a clue', () => {
    const next = play(createGame(puzzle), indexOf(0, 0), 9); // (0,0) is a clue: 5
    expect(next.grid[indexOf(0, 0)]).toBe(5);
  });

  it('clears a cell when the same digit is typed again, or on erase', () => {
    let state = play(createGame(puzzle), indexOf(0, 2), 4);
    state = gameReducer(state, { type: 'enter', digit: 4 });
    expect(state.grid[indexOf(0, 2)]).toBe(0);

    state = gameReducer(state, { type: 'enter', digit: 7 });
    state = gameReducer(state, { type: 'erase' });
    expect(state.grid[indexOf(0, 2)]).toBe(0);
  });

  it('wraps around the edges when moving', () => {
    let state = gameReducer(createGame(puzzle), { type: 'select', index: indexOf(0, 0) });
    state = gameReducer(state, { type: 'move', rowStep: 0, colStep: -1 });
    expect(state.selected).toBe(indexOf(0, 8));
    state = gameReducer(state, { type: 'move', rowStep: -1, colStep: 0 });
    expect(state.selected).toBe(indexOf(8, 8));
  });

  it('detects a win once every cell is correct', () => {
    let state = createGame(puzzle);
    puzzle.solution.forEach((digit, i) => {
      if (puzzle.puzzle[i] === 0) state = play(state, i, digit);
    });
    expect(state.won).toBe(true);
  });
});
