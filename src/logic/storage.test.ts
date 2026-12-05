import { describe, expect, it } from 'vitest';
import { indexOf, parseGrid } from './board';
import { createGame, gameReducer, type GameAction, type GameState } from './game';
import { fromSavedGame, readBestTimes, toSavedGame } from './storage';
import { formatTime } from './time';
import type { Puzzle } from './types';

const puzzle: Puzzle = {
  puzzle: parseGrid(
    '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79',
  ),
  solution: parseGrid(
    '534678912672195348198342567859761423426853791713924856961537284287419635345286179',
  ),
  difficulty: 'medium',
};

function run(state: GameState, ...actions: GameAction[]): GameState {
  return actions.reduce(gameReducer, state);
}

describe('saving and loading', () => {
  it('gets the same game back after a save', () => {
    const state = run(
      createGame(puzzle),
      { type: 'select', index: indexOf(0, 2) },
      { type: 'enter', digit: 4 },
      { type: 'toggleNoteMode' },
      { type: 'select', index: indexOf(0, 3) },
      { type: 'enter', digit: 6 },
      { type: 'enter', digit: 2 },
      { type: 'tick' },
      { type: 'tick' },
    );
    // JSON round trip, exactly like localStorage does.
    const saved = JSON.parse(JSON.stringify(toSavedGame(state)));
    const loaded = fromSavedGame(saved, { medium: 99 });

    expect(loaded).not.toBeNull();
    expect(loaded!.grid).toEqual(state.grid);
    expect(loaded!.notes).toEqual(state.notes);
    expect(loaded!.notes[indexOf(0, 3)]).toEqual([2, 6]);
    expect(loaded!.elapsed).toBe(2);
    expect(loaded!.noteMode).toBe(true);
    expect(loaded!.puzzle.difficulty).toBe('medium');
    expect(loaded!.bestTimes).toEqual({ medium: 99 });
  });

  it('rejects broken or old data instead of crashing', () => {
    const good = toSavedGame(createGame(puzzle));
    expect(fromSavedGame(null)).toBeNull();
    expect(fromSavedGame('hello')).toBeNull();
    expect(fromSavedGame({ ...good, version: 0 })).toBeNull();
    expect(fromSavedGame({ ...good, grid: 'abc' })).toBeNull();
    expect(fromSavedGame({ ...good, notes: ['x'] })).toBeNull();
    expect(fromSavedGame({ ...good, elapsed: -5 })).toBeNull();
  });

  it('rejects a save where a clue was changed', () => {
    const good = toSavedGame(createGame(puzzle));
    const tampered = '9' + good.grid.slice(1); // the first clue is 5
    expect(fromSavedGame({ ...good, grid: tampered })).toBeNull();
  });

  it('remembers a paused game, and loads older saves as not paused', () => {
    const paused = run(createGame(puzzle), { type: 'togglePause' });
    const saved = toSavedGame(paused);
    expect(fromSavedGame(saved)!.paused).toBe(true);

    const oldSave: Record<string, unknown> = { ...saved };
    delete oldSave.paused;
    expect(fromSavedGame(oldSave)!.paused).toBe(false);
  });

  it('keeps only valid best times', () => {
    expect(readBestTimes({ easy: 120, medium: 'fast', hard: -1 })).toEqual({ easy: 120 });
    expect(readBestTimes(null)).toEqual({});
  });
});

describe('timer and best times', () => {
  /** Plays the whole solution into the grid. */
  function solveAll(state: GameState): GameState {
    puzzle.solution.forEach((digit, i) => {
      if (puzzle.puzzle[i] === 0) {
        state = run(state, { type: 'select', index: i }, { type: 'enter', digit });
      }
    });
    return state;
  }

  it('counts seconds and stops when the puzzle is solved', () => {
    let state = run(createGame(puzzle), { type: 'tick' }, { type: 'tick' }, { type: 'tick' });
    expect(state.elapsed).toBe(3);
    state = run(solveAll(state), { type: 'tick' });
    expect(state.won).toBe(true);
    expect(state.elapsed).toBe(3);
  });

  it('records a best time, and only replaces it with a faster one', () => {
    const fast = solveAll(run(createGame(puzzle), { type: 'tick' }));
    expect(fast.newRecord).toBe(true);
    expect(fast.bestTimes.medium).toBe(1);

    // A new game keeps the record. Solving it slower isn't a new record.
    let slow = run(fast, { type: 'newGame', puzzle }, { type: 'tick' }, { type: 'tick' });
    slow = solveAll(slow);
    expect(slow.newRecord).toBe(false);
    expect(slow.bestTimes.medium).toBe(1);
  });

  it('formats times', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(65)).toBe('1:05');
    expect(formatTime(3725)).toBe('1:02:05');
  });
});