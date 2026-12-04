/**
 * A Sudoku grid stored as a flat array of 81 numbers, row by row.
 * Index 0 is the top-left cell, index 80 the bottom-right.
 * 0 means "empty", 1-9 are filled cells.
 */
export type Grid = number[];

export const EMPTY = 0;

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Puzzle {
  /** The starting grid shown to the player (with empty cells). */
  puzzle: Grid;
  /** The one and only full solution. */
  solution: Grid;
  difficulty: Difficulty;
}

/** Fastest solve time in seconds for each difficulty (missing = never solved). */
export type BestTimes = Partial<Record<Difficulty, number>>;
