import type { ReactNode } from 'react';
import { colOf, rowOf } from '../logic/board';
import { EMPTY } from '../logic/types';

interface CellProps {
  index: number;
  value: number;
  /** Pencil marks in this cell (only shown while it's empty). */
  notes: number[];
  given: boolean;
  selected: boolean;
  /** Shares a row, column or box with the selected cell. */
  related: boolean;
  /** Holds the same digit as the selected cell. */
  sameDigit: boolean;
  conflict: boolean;
  /** This cell's part in the current hint, if any. */
  hintRole: HintRole;
  onSelect: (index: number) => void;
}

/**
 * target = the cell the hint fills in, cause = the cells the reasoning uses,
 * area = the row/column/box it happens in, mistake = a wrong digit.
 */
export type HintRole = 'target' | 'cause' | 'area' | 'mistake' | null;

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export function Cell({
  index,
  value,
  notes,
  given,
  selected,
  related,
  sameDigit,
  conflict,
  hintRole,
  onSelect,
}: CellProps) {
  // Build the class list from the true conditions, e.g. "cell given selected".
  const className = [
    'cell',
    given && 'given',
    selected && 'selected',
    related && 'related',
    sameDigit && 'same-digit',
    conflict && 'conflict',
    hintRole && `hint-${hintRole}`, // e.g. "hint-target"
  ]
    .filter(Boolean)
    .join(' ');

  let description = value === EMPTY ? 'empty' : String(value);
  if (value === EMPTY && notes.length > 0) description += `, notes ${notes.join(' ')}`;
  const label = `Row ${rowOf(index) + 1}, column ${colOf(index) + 1}, ${description}`;

  // The digit, a 3x3 grid of notes, or nothing. Each note keeps a fixed
  // position (1 top-left, 9 bottom-right); digits not noted are left blank.
  let content: ReactNode = null;
  if (value !== EMPTY) {
    content = value;
  } else if (notes.length > 0) {
    content = (
      <span className="notes" aria-hidden="true">
        {DIGITS.map((d) => (
          <span key={d}>{notes.includes(d) ? d : ''}</span>
        ))}
      </span>
    );
  }

  // A <button>, not a text input, so a cell can never hold invalid text.
  // Digits come from the keyboard handler or the number pad.
  return (
    <button type="button" className={className} aria-label={label} onClick={() => onSelect(index)}>
      {content}
    </button>
  );
}