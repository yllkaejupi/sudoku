import { PEERS } from '../logic/board';
import type { Notes } from '../logic/game';
import type { HintHighlights } from '../logic/hint';
import type { Grid } from '../logic/types';
import { EMPTY } from '../logic/types';
import { Cell, type HintRole } from './Cell';

interface BoardProps {
  grid: Grid;
  notes: Notes;
  givens: Grid;
  selected: number | null;
  conflicts: Set<number>;
  hint: HintHighlights;
  onSelect: (index: number) => void;
}

/** One role per cell. If a cell has several, the most important one wins. */
function hintRoleOf(hint: HintHighlights, index: number): HintRole {
  if (hint.mistakes.has(index)) return 'mistake';
  if (hint.target === index) return 'target';
  if (hint.cause.has(index)) return 'cause';
  if (hint.area.has(index)) return 'area';
  return null;
}

export function Board({ grid, notes, givens, selected, conflicts, hint, onSelect }: BoardProps) {
  // Work out the highlights once per render, not once per cell.
  const related = new Set(selected === null ? [] : PEERS[selected]);
  const selectedValue = selected === null ? EMPTY : grid[selected];

  return (
    <div className="board" role="grid">
      {grid.map((value, index) => (
        <Cell
          key={index}
          index={index}
          value={value}
          notes={notes[index]}
          given={givens[index] !== EMPTY}
          selected={index === selected}
          related={related.has(index)}
          sameDigit={value !== EMPTY && value === selectedValue}
          conflict={conflicts.has(index)}
          hintRole={hintRoleOf(hint, index)}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
