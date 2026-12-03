import { PEERS } from '../logic/board';
import type { Notes } from '../logic/game';
import type { Grid } from '../logic/types';
import { EMPTY } from '../logic/types';
import { Cell } from './Cell';

interface BoardProps {
  grid: Grid;
  notes: Notes;
  givens: Grid;
  selected: number | null;
  conflicts: Set<number>;
  onSelect: (index: number) => void;
}

export function Board({ grid, notes, givens, selected, conflicts, onSelect }: BoardProps) {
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
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
