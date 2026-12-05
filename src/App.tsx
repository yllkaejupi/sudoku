import { useMemo, useState } from 'react';
import { Board } from './components/Board';
import { HintPanel } from './components/HintPanel';
import { NumberPad } from './components/NumberPad';
import { Toolbar } from './components/Toolbar';
import { useGame } from './hooks/useGame';
import { useKeyboardControls } from './hooks/useKeyboardControls';
import { findConflicts } from './logic/board';
import { getHintHighlights } from './logic/hint';
import { formatTime } from './logic/time';
import type { Difficulty } from './logic/types';
import { generateInBackground } from './workers/generateInBackground';
import './App.css';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

export default function App() {
  const [state, dispatch] = useGame();
  useKeyboardControls(dispatch);
  // The difficulty being generated right now, or null. It's screen state,
  // not game state, so it lives outside the reducer.
  const [generating, setGenerating] = useState<Difficulty | null>(null);

  // Recalculate clashes only when the grid actually changes, not every
  // second when the clock ticks.
  const conflicts = useMemo(() => findConflicts(state.grid), [state.grid]);
  const hintHighlights = useMemo(() => getHintHighlights(state.hint), [state.hint]);

  const { difficulty } = state.puzzle;
  const best = state.bestTimes[difficulty];
  const togglePause = () => dispatch({ type: 'togglePause' });

  async function newGame(next: Difficulty) {
    if (generating !== null) return; // one at a time
    // Confirm before throwing away progress. This checks the board, not the
    // undo history, because the history isn't saved and is empty after a reload.
    const hasProgress =
      state.grid.some((value, i) => value !== state.puzzle.puzzle[i]) ||
      state.notes.some((cellNotes) => cellNotes.length > 0);
    const inProgress = hasProgress && !state.won;
    if (inProgress && !window.confirm('Start a new game? Your current progress will be lost.')) {
      return;
    }
    setGenerating(next);
    const puzzle = await generateInBackground(next);
    dispatch({ type: 'newGame', puzzle });
    setGenerating(null);
  }

  return (
    <main className="app">
      <header>
        <h1>Sudoku</h1>
        <div className="difficulty">
          {DIFFICULTIES.map((d) => (
            <button
              key={d}
              type="button"
              className={d === difficulty ? 'active' : ''}
              onClick={() => newGame(d)}
              disabled={generating !== null}
            >
              {d}
            </button>
          ))}
        </div>
      </header>

      <div className="status">
        <div className="clock">
          <span className="timer" aria-label="Time">
            {formatTime(state.elapsed)}
          </span>
          {!state.won && (
            <button type="button" className="pause-button" onClick={togglePause} title="Pause (P)">
              {state.paused ? '▶ Resume' : '⏸ Pause'}
            </button>
          )}
        </div>
        <span className="best">
          {generating !== null
            ? `Generating a new ${generating} puzzle…`
            : best === undefined
              ? 'No best time yet'
              : `Best ${formatTime(best)}`}
        </span>
      </div>

      <div className="board-area">
        {/* inert: while paused, the hidden board can't be clicked, focused or read. */}
        <div inert={state.paused}>
          <Board
            grid={state.grid}
            notes={state.notes}
            givens={state.puzzle.puzzle}
            selected={state.selected}
            conflicts={conflicts}
            hint={hintHighlights}
            onSelect={(index) => dispatch({ type: 'select', index })}
          />
        </div>
        {state.paused && (
          // Covers the board, so pausing can't be used to study the puzzle
          // while the clock is stopped.
          <div className="pause-cover">
            <p>Paused</p>
            <button type="button" onClick={togglePause}>
              Resume
            </button>
          </div>
        )}
      </div>

      {state.won ? (
        <div className="win">
          <p>
            Solved in {formatTime(state.elapsed)}
            {state.hintsUsed > 0 &&
              ` with ${state.hintsUsed} hint${state.hintsUsed === 1 ? '' : 's'}`}
            {state.newRecord && <span className="record"> · New best time!</span>}
          </p>
          <button type="button" onClick={() => newGame(difficulty)}>
            New game
          </button>
        </div>
      ) : (
        <div className="controls" inert={state.paused}>
          {state.hint !== null && (
            <HintPanel
              hint={state.hint}
              onApply={() => dispatch({ type: 'applyHint' })}
              onClearMistakes={() => dispatch({ type: 'clearMistakes' })}
              onClose={() => dispatch({ type: 'closeHint' })}
            />
          )}
          <Toolbar
            canUndo={state.past.length > 0}
            canRedo={state.future.length > 0}
            noteMode={state.noteMode}
            onUndo={() => dispatch({ type: 'undo' })}
            onRedo={() => dispatch({ type: 'redo' })}
            onToggleNotes={() => dispatch({ type: 'toggleNoteMode' })}
            onHint={() => dispatch({ type: 'hint' })}
          />
          <NumberPad
            grid={state.grid}
            noteMode={state.noteMode}
            onDigit={(digit) => dispatch({ type: 'enter', digit })}
            onErase={() => dispatch({ type: 'erase' })}
          />
        </div>
      )}

      <p className="help">
        Click a cell, then type 1–9. Arrows move, Backspace erases, N toggles notes, H shows a
        hint, P pauses, Ctrl+Z undoes. Your game is saved automatically.
      </p>
    </main>
  );
}