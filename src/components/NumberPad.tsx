import type { Grid } from '../logic/types';

interface NumberPadProps {
  grid: Grid;
  noteMode: boolean;
  onDigit: (digit: number) => void;
  onErase: () => void;
}

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** On-screen buttons, so the game also works on phones without a keyboard. */
export function NumberPad({ grid, noteMode, onDigit, onErase }: NumberPadProps) {
  // How many of each digit are still missing. Once a digit is on the board
  // 9 times, its button is disabled.
  const remaining = (digit: number) => 9 - grid.filter((v) => v === digit).length;

  return (
    <div className={noteMode ? 'number-pad note-mode' : 'number-pad'}>
      {DIGITS.map((digit) => {
        const left = remaining(digit);
        return (
          <button
            key={digit}
            type="button"
            onClick={() => onDigit(digit)}
            disabled={left <= 0}
            aria-label={`${digit}, ${left} left`}
          >
            <span className="digit">{digit}</span>
            <span className="left">{Math.max(left, 0)}</span>
          </button>
        );
      })}
      <button type="button" className="erase" onClick={onErase}>
        Erase
      </button>
    </div>
  );
}
