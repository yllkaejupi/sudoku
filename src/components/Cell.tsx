import { colOf, rowOf } from '../logic/board';
import { EMPTY } from '../logic/types';

interface CellProps {
  index: number;
  value: number;
  given: boolean;
  selected: boolean;
  /** Shares a row, column or box with the selected cell. */
  related: boolean;
  /** Holds the same digit as the selected cell. */
  sameDigit: boolean;
  conflict: boolean;
  onSelect: (index: number) => void;
}

export function Cell({
  index,
  value,
  given,
  selected,
  related,
  sameDigit,
  conflict,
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
  ]
    .filter(Boolean)
    .join(' ');

  const label = `Row ${rowOf(index) + 1}, column ${colOf(index) + 1}, ${
    value === EMPTY ? 'empty' : value
  }`;

  // A <button>, not a text input. You can't type "12" into a button, so the
  // old input-filter bugs simply can't happen. Digits come from the keyboard
  // handler in App or the number pad instead.
  return (
    <button type="button" className={className} aria-label={label} onClick={() => onSelect(index)}>
      {value === EMPTY ? '' : value}
    </button>
  );
}
