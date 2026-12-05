import { describe, expect, it } from 'vitest';
import { indexOf, parseGrid } from './board';
import { createGame, gameReducer, type GameAction, type GameState } from './game';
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

/** Helper: run several actions one after another. */
function run(state: GameState, ...actions: GameAction[]): GameState {
  return actions.reduce(gameReducer, state);
}

/** Helper: select a cell and type a digit in it. */
function play(state: GameState, index: number, digit: number): GameState {
  return run(state, { type: 'select', index }, { type: 'enter', digit });
}

// Two empty cells in the top row, used in several tests.
const A = indexOf(0, 2);
const B = indexOf(0, 3);

describe('entering digits', () => {
  it('fills an empty cell and leaves the old state untouched', () => {
    const start = createGame(puzzle);
    const next = play(start, A, 4);
    expect(next.grid[A]).toBe(4);
    expect(start.grid[A]).toBe(0);
  });

  it('refuses to change a clue', () => {
    const next = play(createGame(puzzle), indexOf(0, 0), 9); // (0,0) is a clue: 5
    expect(next.grid[indexOf(0, 0)]).toBe(5);
  });

  it('clears a cell when the same digit is typed again, or on erase', () => {
    let state = play(createGame(puzzle), A, 4);
    state = run(state, { type: 'enter', digit: 4 });
    expect(state.grid[A]).toBe(0);

    state = run(state, { type: 'enter', digit: 7 }, { type: 'erase' });
    expect(state.grid[A]).toBe(0);
  });

  it('wraps around the edges when moving', () => {
    let state = run(createGame(puzzle), { type: 'select', index: indexOf(0, 0) });
    state = run(state, { type: 'move', rowStep: 0, colStep: -1 });
    expect(state.selected).toBe(indexOf(0, 8));
    state = run(state, { type: 'move', rowStep: -1, colStep: 0 });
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

describe('notes', () => {
  const noteMode: GameAction = { type: 'toggleNoteMode' };

  it('adds and removes pencil marks, kept in order', () => {
    let state = run(createGame(puzzle), noteMode);
    state = play(state, A, 4);
    state = run(state, { type: 'enter', digit: 1 });
    expect(state.notes[A]).toEqual([1, 4]);
    state = run(state, { type: 'enter', digit: 4 });
    expect(state.notes[A]).toEqual([1]);
    expect(state.grid[A]).toBe(0); // notes never fill the cell
  });

  it('placing a digit clears that cell and removes the digit from peer notes', () => {
    let state = run(createGame(puzzle), noteMode);
    state = play(state, A, 2);
    state = play(state, B, 2); // B is in the same row as A
    state = run(state, noteMode); // back to normal mode
    state = play(state, A, 2);
    expect(state.notes[A]).toEqual([]);
    expect(state.notes[B]).toEqual([]);
  });

  it('erase removes notes when the cell has no digit', () => {
    let state = run(createGame(puzzle), noteMode);
    state = play(state, A, 4);
    state = run(state, { type: 'erase' });
    expect(state.notes[A]).toEqual([]);
  });
});

describe('undo and redo', () => {
  it('undoes and redoes moves in order', () => {
    let state = play(createGame(puzzle), A, 4);
    state = play(state, B, 2);
    state = run(state, { type: 'undo' });
    expect(state.grid[B]).toBe(0);
    expect(state.grid[A]).toBe(4);
    state = run(state, { type: 'undo' });
    expect(state.grid[A]).toBe(0);
    state = run(state, { type: 'redo' }, { type: 'redo' });
    expect(state.grid[A]).toBe(4);
    expect(state.grid[B]).toBe(2);
  });

  it('brings back notes that a placed digit removed', () => {
    let state = run(createGame(puzzle), { type: 'toggleNoteMode' });
    state = play(state, B, 2);
    state = run(state, { type: 'toggleNoteMode' });
    state = play(state, A, 2);
    expect(state.notes[B]).toEqual([]);
    state = run(state, { type: 'undo' });
    expect(state.notes[B]).toEqual([2]);
  });

  it('a new move clears the redo list', () => {
    let state = play(createGame(puzzle), A, 4);
    state = run(state, { type: 'undo' });
    state = play(state, B, 2);
    expect(state.future).toEqual([]);
  });

  it('does not record moves that change nothing', () => {
    const state = run(createGame(puzzle), { type: 'select', index: A }, { type: 'erase' });
    expect(state.past).toEqual([]);
  });
});

describe('pause', () => {
  const pause: GameAction = { type: 'togglePause' };

  it('stops the clock and blocks moves until resumed', () => {
    let state = run(createGame(puzzle), { type: 'select', index: A }, pause);
    expect(state.paused).toBe(true);

    state = run(state, { type: 'tick' }, { type: 'enter', digit: 4 }, { type: 'hint' });
    expect(state.elapsed).toBe(0);
    expect(state.grid[A]).toBe(0);
    expect(state.hint).toBeNull();

    state = run(state, pause, { type: 'tick' }, { type: 'enter', digit: 4 });
    expect(state.paused).toBe(false);
    expect(state.elapsed).toBe(1);
    expect(state.grid[A]).toBe(4);
  });

  it('a new game starts unpaused', () => {
    const state = run(createGame(puzzle), pause, { type: 'newGame', puzzle });
    expect(state.paused).toBe(false);
  });

  it('cannot pause a solved game', () => {
    let state = createGame(puzzle);
    puzzle.solution.forEach((digit, i) => {
      if (puzzle.puzzle[i] === 0) state = play(state, i, digit);
    });
    expect(run(state, pause).paused).toBe(false);
  });
});