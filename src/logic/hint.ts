import {
  applyStep,
  cellName,
  computeCandidates,
  findNextStep,
  type Step,
} from './techniques';
import { EMPTY, type Grid } from './types';

/**
 * What the Hint button can tell you. Each kind has different data, so this
 * is a discriminated union again (like the game actions).
 */
export type Hint =
  /** Some of your digits are wrong. Hints from a wrong board would be wrong too. */
  | { kind: 'mistakes'; cells: number[] }
  /** The reasoning to the next digit. The last step places it; any before it
   *  rule out candidates that make that last step possible. */
  | { kind: 'steps'; steps: Step[] }
  /** None of our techniques work here, so we just reveal one cell. */
  | { kind: 'reveal'; index: number; digit: number; explanation: string };

/** The cell and digit a hint would fill in, if it fills one in. */
export function hintPlacement(hint: Hint): { index: number; digit: number } | null {
  if (hint.kind === 'reveal') return { index: hint.index, digit: hint.digit };
  if (hint.kind === 'steps') return hint.steps[hint.steps.length - 1].placement;
  return null;
}

/** The next hint, or null if the board is already full and correct. */
export function findHint(grid: Grid, solution: Grid): Hint | null {
  const mistakes = grid
    .map((value, i) => (value !== EMPTY && value !== solution[i] ? i : -1))
    .filter((i) => i !== -1);
  if (mistakes.length > 0) return { kind: 'mistakes', cells: mistakes };
  if (!grid.includes(EMPTY)) return null; // solved: nothing left to hint

  // Work on a private copy of the grid and candidates. Steps that only rule
  // out candidates are applied here and remembered, until we reach a step
  // that actually places a digit.
  let current = { grid, candidates: computeCandidates(grid) };
  const steps: Step[] = [];

  for (let attempts = 0; attempts < 100; attempts++) {
    const step = findNextStep(current.grid, current.candidates);
    if (step === null) break; // our techniques have run out
    steps.push(step);
    if (step.placement !== null) return { kind: 'steps', steps };
    current = applyStep(current.grid, current.candidates, step);
  }

  // Stuck: reveal the empty cell with the fewest candidates (the most useful).
  const empty = grid.map((_, i) => i).filter((i) => grid[i] === EMPTY);
  const index = empty.reduce((best, i) =>
    current.candidates[i].length < current.candidates[best].length ? i : best,
  );
  return {
    kind: 'reveal',
    index,
    digit: solution[index],
    explanation:
      `The next move needs a technique this solver doesn't know yet, ` +
      `so here's the answer for ${cellName(index)}: ${solution[index]}.`,
  };
}

/** Which cells to highlight on the board for a hint. */
export interface HintHighlights {
  target: number | null;
  cause: Set<number>;
  area: Set<number>;
  mistakes: Set<number>;
}

export function getHintHighlights(hint: Hint | null): HintHighlights {
  const result: HintHighlights = {
    target: null,
    cause: new Set(),
    area: new Set(),
    mistakes: new Set(),
  };
  if (hint === null) return result;

  if (hint.kind === 'mistakes') {
    result.mistakes = new Set(hint.cells);
  } else if (hint.kind === 'reveal') {
    result.target = hint.index;
  } else {
    // Show the final step on the board. Earlier steps are explained in text.
    const last = hint.steps[hint.steps.length - 1];
    result.target = last.placement?.index ?? null;
    result.cause = new Set(last.highlights);
    result.area = new Set(last.area);
  }
  return result;
}
