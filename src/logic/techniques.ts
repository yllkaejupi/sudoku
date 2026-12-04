import { boxOf, colOf, getCandidates, PEERS, rowOf } from './board';
import { EMPTY, type Grid } from './types';

/**
 * For each cell, the digits that could still go there. Filled cells have [].
 * Unlike the player's notes, these are always complete and correct.
 */
export type Candidates = number[][];

// --- Units: the 27 groups that must each contain 1-9 ----------------------

export interface Unit {
  kind: 'row' | 'column' | 'box';
  index: number;
  cells: number[];
}

const NINE = [0, 1, 2, 3, 4, 5, 6, 7, 8];

export const ROWS: Unit[] = NINE.map((r) => ({
  kind: 'row',
  index: r,
  cells: NINE.map((c) => r * 9 + c),
}));

export const COLUMNS: Unit[] = NINE.map((c) => ({
  kind: 'column',
  index: c,
  cells: NINE.map((r) => r * 9 + c),
}));

export const BOXES: Unit[] = NINE.map((b) => ({
  kind: 'box',
  index: b,
  cells: Array.from({ length: 81 }, (_, i) => i).filter((i) => boxOf(i) === b),
}));

/** Boxes first: that's where people usually spot the easiest moves. */
const UNITS: Unit[] = [...BOXES, ...ROWS, ...COLUMNS];

const BOX_NAMES = [
  'top-left',
  'top-middle',
  'top-right',
  'middle-left',
  'centre',
  'middle-right',
  'bottom-left',
  'bottom-middle',
  'bottom-right',
];

export function unitName(unit: Unit): string {
  return unit.kind === 'box' ? `the ${BOX_NAMES[unit.index]} box` : `${unit.kind} ${unit.index + 1}`;
}

export function cellName(index: number): string {
  return `row ${rowOf(index) + 1}, column ${colOf(index) + 1}`;
}

/** "1", "1 and 2", "1, 2 and 3" */
function listDigits(digits: number[]): string {
  if (digits.length <= 1) return digits.join('');
  return `${digits.slice(0, -1).join(', ')} and ${digits[digits.length - 1]}`;
}

// --- Steps -----------------------------------------------------------------

export type TechniqueId =
  | 'hiddenSingle'
  | 'nakedSingle'
  | 'pointing'
  | 'claiming'
  | 'nakedPair'
  | 'hiddenPair'
  | 'nakedTriple';

export interface CellDigit {
  index: number;
  digit: number;
}

/** One logical move, with everything needed to show and explain it. */
export interface Step {
  technique: TechniqueId;
  /** The digit this step places, or null if it only rules candidates out. */
  placement: CellDigit | null;
  /** Candidates this step rules out. */
  eliminations: CellDigit[];
  /** The key cells the reasoning is based on (highlighted strongly). */
  highlights: number[];
  /** The row, column or box the reasoning happens in (highlighted lightly). */
  area: number[];
  explanation: string;
}

interface Technique {
  id: TechniqueId;
  name: string;
  /** 1 = easy, 2 = medium, 3 = hard. Used for the difficulty rating later. */
  level: 1 | 2 | 3;
  find: (grid: Grid, candidates: Candidates) => Step | null;
}

export function computeCandidates(grid: Grid): Candidates {
  return grid.map((_, i) => getCandidates(grid, i));
}

/** All ways to pick `size` items from `items`, e.g. pairs from a list. */
function combinations<T>(items: T[], size: number): T[][] {
  if (size === 0) return [[]];
  const result: T[][] = [];
  items.forEach((item, i) => {
    for (const rest of combinations(items.slice(i + 1), size - 1)) {
      result.push([item, ...rest]);
    }
  });
  return result;
}

// --- The techniques, easiest first ---------------------------------------

/** A digit that fits in only one cell of a row, column or box. */
const hiddenSingle: Technique = {
  id: 'hiddenSingle',
  name: 'Hidden single',
  level: 1,
  find(grid, candidates) {
    for (const unit of UNITS) {
      for (let digit = 1; digit <= 9; digit++) {
        if (unit.cells.some((i) => grid[i] === digit)) continue; // already placed
        const spots = unit.cells.filter((i) => candidates[i].includes(digit));
        if (spots.length !== 1) continue;

        const [index] = spots;
        // The placed digits that rule out the unit's other empty cells.
        const blockers = new Set<number>();
        for (const i of unit.cells) {
          if (i === index || grid[i] !== EMPTY) continue;
          const blocker = PEERS[i].find((peer) => grid[peer] === digit);
          if (blocker !== undefined) blockers.add(blocker);
        }

        return {
          technique: 'hiddenSingle',
          placement: { index, digit },
          eliminations: [],
          highlights: [...blockers],
          area: unit.cells,
          explanation:
            `${digit} can only go in one cell of ${unitName(unit)}: ${cellName(index)}. ` +
            `Every other empty cell there is ruled out (look at the highlighted ${digit}s).`,
        };
      }
    }
    return null;
  },
};

/** A cell where only one digit is still possible. */
const nakedSingle: Technique = {
  id: 'nakedSingle',
  name: 'Naked single',
  level: 1,
  find(grid, candidates) {
    for (let index = 0; index < 81; index++) {
      if (grid[index] !== EMPTY || candidates[index].length !== 1) continue;
      const digit = candidates[index][0];

      // For each other digit, one cell in the same row, column or box that has it.
      const blockers: number[] = [];
      for (let other = 1; other <= 9; other++) {
        if (other === digit) continue;
        const blocker = PEERS[index].find((peer) => grid[peer] === other);
        if (blocker !== undefined) blockers.push(blocker);
      }

      const explanation =
        blockers.length === 8
          ? `${cellName(index)} can only be ${digit}. Its row, column and box already contain every other digit.`
          : `${cellName(index)} can only be ${digit}: every other digit has been ruled out for it.`;

      return {
        technique: 'nakedSingle',
        placement: { index, digit },
        eliminations: [],
        highlights: blockers,
        area: [],
        explanation,
      };
    }
    return null;
  },
};

/**
 * Inside a box, a digit can only go in one row (or column). The box's copy of
 * that digit must be in that line, so the rest of the line can't have it.
 */
const pointing: Technique = {
  id: 'pointing',
  name: 'Pointing',
  level: 2,
  find(_grid, candidates) {
    for (const box of BOXES) {
      for (let digit = 1; digit <= 9; digit++) {
        const spots = box.cells.filter((i) => candidates[i].includes(digit));
        if (spots.length < 2) continue;

        const sameRow = spots.every((i) => rowOf(i) === rowOf(spots[0]));
        const sameCol = spots.every((i) => colOf(i) === colOf(spots[0]));
        const line = sameRow ? ROWS[rowOf(spots[0])] : sameCol ? COLUMNS[colOf(spots[0])] : null;
        if (line === null) continue;

        const targets = line.cells.filter(
          (i) => !box.cells.includes(i) && candidates[i].includes(digit),
        );
        if (targets.length === 0) continue;

        return {
          technique: 'pointing',
          placement: null,
          eliminations: targets.map((index) => ({ index, digit })),
          highlights: spots,
          area: box.cells,
          explanation:
            `In ${unitName(box)}, ${digit} can only go in ${unitName(line)}. ` +
            `So that box's ${digit} will be somewhere in ${unitName(line)}, ` +
            `which means no other cell of ${unitName(line)} can be ${digit}.`,
        };
      }
    }
    return null;
  },
};

/**
 * The opposite of pointing: in a row or column, a digit can only go inside one
 * box. So the rest of that box can't have it.
 */
const claiming: Technique = {
  id: 'claiming',
  name: 'Box/line reduction',
  level: 2,
  find(_grid, candidates) {
    for (const line of [...ROWS, ...COLUMNS]) {
      for (let digit = 1; digit <= 9; digit++) {
        const spots = line.cells.filter((i) => candidates[i].includes(digit));
        if (spots.length < 2 || !spots.every((i) => boxOf(i) === boxOf(spots[0]))) continue;

        const box = BOXES[boxOf(spots[0])];
        const targets = box.cells.filter(
          (i) => !line.cells.includes(i) && candidates[i].includes(digit),
        );
        if (targets.length === 0) continue;

        return {
          technique: 'claiming',
          placement: null,
          eliminations: targets.map((index) => ({ index, digit })),
          highlights: spots,
          area: line.cells,
          explanation:
            `In ${unitName(line)}, ${digit} can only go inside ${unitName(box)}. ` +
            `So ${unitName(line)}'s ${digit} uses up that box's ${digit}, ` +
            `and the box's other cells can't be ${digit}.`,
        };
      }
    }
    return null;
  },
};

/**
 * N cells in a unit that, between them, can only hold the same N digits
 * (e.g. two cells that are both "3 or 7"). Those digits must go in those
 * cells, so the rest of the unit can't have them.
 */
function nakedSubset(size: 2 | 3): Technique {
  const id = size === 2 ? 'nakedPair' : 'nakedTriple';
  return {
    id,
    name: size === 2 ? 'Naked pair' : 'Naked triple',
    level: 3,
    find(grid, candidates) {
      for (const unit of UNITS) {
        const options = unit.cells.filter(
          (i) => candidates[i].length >= 2 && candidates[i].length <= size,
        );
        for (const group of combinations(options, size)) {
          const digits = [...new Set(group.flatMap((i) => candidates[i]))].sort((a, b) => a - b);
          if (digits.length !== size) continue;

          const eliminations: CellDigit[] = [];
          for (const i of unit.cells) {
            if (group.includes(i) || grid[i] !== EMPTY) continue;
            for (const digit of candidates[i]) {
              if (digits.includes(digit)) eliminations.push({ index: i, digit });
            }
          }
          if (eliminations.length === 0) continue;

          const names = size === 2 ? 'These two cells' : 'These three cells';
          return {
            technique: id,
            placement: null,
            eliminations,
            highlights: group,
            area: unit.cells,
            explanation:
              `${names} in ${unitName(unit)} can only hold ${listDigits(digits)}. ` +
              `Between them they must use up all of those digits, ` +
              `so no other cell in ${unitName(unit)} can be ${listDigits(digits).replace(' and ', ' or ')}.`,
          };
        }
      }
      return null;
    },
  };
}

/**
 * Two digits that, in some unit, can only go in the same two cells. Those
 * cells must be those two digits, so any other candidates in them are wrong.
 */
const hiddenPair: Technique = {
  id: 'hiddenPair',
  name: 'Hidden pair',
  level: 3,
  find(grid, candidates) {
    for (const unit of UNITS) {
      const spotsOf = (digit: number) => unit.cells.filter((i) => candidates[i].includes(digit));
      const missing = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(
        (d) => !unit.cells.some((i) => grid[i] === d),
      );

      for (const [a, b] of combinations(missing, 2)) {
        const spotsA = spotsOf(a);
        const spotsB = spotsOf(b);
        if (spotsA.length !== 2 || spotsB.length !== 2) continue;
        if (spotsA[0] !== spotsB[0] || spotsA[1] !== spotsB[1]) continue;

        const eliminations = spotsA.flatMap((index) =>
          candidates[index].filter((d) => d !== a && d !== b).map((digit) => ({ index, digit })),
        );
        if (eliminations.length === 0) continue;

        return {
          technique: 'hiddenPair',
          placement: null,
          eliminations,
          highlights: spotsA,
          area: unit.cells,
          explanation:
            `In ${unitName(unit)}, ${a} and ${b} can only go in these two cells. ` +
            `So these cells must be ${a} and ${b}, and can't be anything else.`,
        };
      }
    }
    return null;
  },
};

/** In the order a person would usually look for them. */
export const TECHNIQUES: Technique[] = [
  hiddenSingle,
  nakedSingle,
  pointing,
  claiming,
  nakedSubset(2),
  hiddenPair,
  nakedSubset(3),
];

export const TECHNIQUE_NAMES = Object.fromEntries(
  TECHNIQUES.map((t) => [t.id, t.name]),
) as Record<TechniqueId, string>;

// --- Using the techniques --------------------------------------------------

/**
 * The easiest step available, or null if none of our techniques apply.
 * `maxLevel` skips harder techniques (the generator uses this to save time).
 */
export function findNextStep(grid: Grid, candidates: Candidates, maxLevel = 3): Step | null {
  for (const technique of TECHNIQUES) {
    if (technique.level > maxLevel) break; // the list is sorted by level
    const step = technique.find(grid, candidates);
    if (step !== null) return step;
  }
  return null;
}

/** The grid and candidates after a step. The inputs aren't changed. */
export function applyStep(
  grid: Grid,
  candidates: Candidates,
  step: Step,
): { grid: Grid; candidates: Candidates } {
  let nextGrid = grid;
  const next = [...candidates];

  if (step.placement !== null) {
    const { index, digit } = step.placement;
    nextGrid = [...grid];
    nextGrid[index] = digit;
    next[index] = [];
    for (const peer of PEERS[index]) next[peer] = next[peer].filter((d) => d !== digit);
  }
  for (const { index, digit } of step.eliminations) {
    next[index] = next[index].filter((d) => d !== digit);
  }

  return { grid: nextGrid, candidates: next };
}

// --- Rating a puzzle -------------------------------------------------------

export interface Rating {
  /** True if our techniques can solve the whole puzzle without guessing. */
  solved: boolean;
  /** The hardest technique level used: 1 easy, 2 medium, 3 hard (0 if none). */
  level: number;
  /** Every technique used, in the order first needed. */
  techniques: TechniqueId[];
}

const LEVEL_OF = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.level])) as Record<
  TechniqueId,
  number
>;

/**
 * Solves the puzzle the way a person would, always using the easiest
 * technique available, and reports what that took. With `maxLevel`, only
 * techniques up to that level are tried.
 *
 * Because every technique is pure logic, a puzzle these techniques solve
 * completely is guaranteed to have exactly one solution.
 */
export function ratePuzzle(puzzle: Grid, maxLevel = 3): Rating {
  let current = { grid: puzzle, candidates: computeCandidates(puzzle) };
  const used = new Set<TechniqueId>();
  let level = 0;

  for (;;) {
    const step = findNextStep(current.grid, current.candidates, maxLevel);
    if (step === null) break;
    used.add(step.technique);
    level = Math.max(level, LEVEL_OF[step.technique]);
    current = applyStep(current.grid, current.candidates, step);
  }

  return { solved: !current.grid.includes(EMPTY), level, techniques: [...used] };
}
