import type { Hint } from '../logic/hint';
import { TECHNIQUE_NAMES } from '../logic/techniques';

interface HintPanelProps {
  hint: Hint;
  onApply: () => void;
  onClearMistakes: () => void;
  onClose: () => void;
}

/** Explains the current hint in words, with buttons to act on it. */
export function HintPanel({ hint, onApply, onClearMistakes, onClose }: HintPanelProps) {
  const close = (
    <button type="button" className="secondary" onClick={onClose}>
      Close
    </button>
  );

  if (hint.kind === 'mistakes') {
    const count = hint.cells.length;
    return (
      <section className="hint-panel mistakes" aria-live="polite">
        <h2>Check your digits</h2>
        <p>
          {count === 1 ? '1 digit doesn’t' : `${count} digits don’t`} match the solution (shown in
          red). Any hint from here would be built on that, so fix {count === 1 ? 'it' : 'them'}{' '}
          first.
        </p>
        <div className="hint-actions">
          <button type="button" onClick={onClearMistakes}>
            Clear {count === 1 ? 'it' : 'them'}
          </button>
          {close}
        </div>
      </section>
    );
  }

  if (hint.kind === 'reveal') {
    return (
      <section className="hint-panel" aria-live="polite">
        <h2>Tough spot</h2>
        <p>{hint.explanation}</p>
        <div className="hint-actions">
          <button type="button" onClick={onApply}>
            Fill it in
          </button>
          {close}
        </div>
      </section>
    );
  }

  // kind === 'steps'. TypeScript knows this because the other two kinds
  // returned above, so `hint.steps` is available here.
  const earlier = hint.steps.slice(0, -1);
  const last = hint.steps[hint.steps.length - 1];

  return (
    // aria-live: screen readers read the hint out when it appears.
    <section className="hint-panel" aria-live="polite">
      <h2>{TECHNIQUE_NAMES[last.technique]}</h2>
      {earlier.length > 0 && (
        <ol className="hint-earlier">
          {earlier.map((step, i) => (
            <li key={i}>
              <strong>{TECHNIQUE_NAMES[step.technique]}:</strong> {step.explanation}
            </li>
          ))}
        </ol>
      )}
      <p>
        {earlier.length > 0 && 'Then: '}
        {last.explanation}
      </p>
      <div className="hint-actions">
        <button type="button" onClick={onApply}>
          Fill it in
        </button>
        {close}
      </div>
    </section>
  );
}
