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
  // Which difficulty is being generated right now, or null. This lives in
  // useState, not the reducer: it's about the screen, not the game itself.
  const [generating, setGenerating] = useState<Difficulty | null>(null);

  // Recalculate clashes only when the grid actually changes, not every
  // second when the clock ticks.
  const conflicts = useMemo(() => findConflicts(state.grid), [state.grid]);
  const hintHighlights = useMemo(() => getHintHighlights(state.hint), [state.hint]);

  const { difficulty } = state.puzzle;
  const best = state.bestTimes[difficulty];

  // "async" lets us use "await" inside: the function pauses at the await
  // until the puzzle arrives, and the page keeps running in the meantime.
  async function newGame(next: Difficulty) {
    if (generating !== null) return; // one at a time
    // Now that games are saved, a mis-click would throw away real progress.
    // (We check the board itself, not the undo history, because the history
    // isn't saved and is empty again after a reload.)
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
        <span className="timer" aria-label="Time">
          {formatTime(state.elapsed)}
        </span>
        <span className="best">
          {generating !== null
            ? `Generating a new ${generating} puzzle…`
            : best === undefined
              ? 'No best time yet'
              : `Best ${formatTime(best)}`}
        </span>
      </div>

      <Board
        grid={state.grid}
        notes={state.notes}
        givens={state.puzzle.puzzle}
        selected={state.selected}
        conflicts={conflicts}
        hint={hintHighlights}
        onSelect={(index) => dispatch({ type: 'select', index })}
      />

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
        <>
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
        </>
      )}

      <p className="help">
        Click a cell, then type 1–9. Arrows move, Backspace erases, N toggles notes, H shows a
        hint, Ctrl+Z undoes. Your game is saved automatically.
      </p>
    </main>
  );
}
