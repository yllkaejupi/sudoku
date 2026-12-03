import { useEffect, useMemo, useReducer } from 'react';
import { Board } from './components/Board';
import { NumberPad } from './components/NumberPad';
import { Toolbar } from './components/Toolbar';
import { findConflicts } from './logic/board';
import { createGame, gameReducer } from './logic/game';
import { generatePuzzle } from './logic/generator';
import type { Difficulty } from './logic/types';
import './App.css';

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

// Which arrow key moves the selection which way: [row step, column step].
const ARROW_STEPS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

export default function App() {
  // useReducer holds the game state. The third argument is a function that
  // builds the first state, so a puzzle is generated once, not on every render.
  const [state, dispatch] = useReducer(gameReducer, 'easy', (difficulty: Difficulty) =>
    createGame(generatePuzzle(difficulty)),
  );

  // Recalculate clashes only when the grid actually changes.
  const conflicts = useMemo(() => findConflicts(state.grid), [state.grid]);

  // Listen for key presses on the whole page.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const key = event.key.toLowerCase();
      // Ctrl on Windows/Linux, Cmd (metaKey) on Mac.
      const modifier = event.ctrlKey || event.metaKey;

      if (modifier && key === 'z') {
        event.preventDefault(); // stop the browser's own undo
        dispatch({ type: event.shiftKey ? 'redo' : 'undo' }); // Ctrl+Shift+Z = redo
      } else if (modifier && key === 'y') {
        event.preventDefault();
        dispatch({ type: 'redo' });
      } else if (modifier || event.altKey) {
        return; // leave other shortcuts (Ctrl+R, Ctrl+C...) to the browser
      } else if (/^[1-9]$/.test(key)) {
        dispatch({ type: 'enter', digit: Number(key) });
      } else if (key === 'backspace' || key === 'delete' || key === '0') {
        dispatch({ type: 'erase' });
      } else if (key === 'n') {
        dispatch({ type: 'toggleNoteMode' });
      } else if (event.key in ARROW_STEPS) {
        event.preventDefault(); // stop the arrow keys from scrolling the page
        const [rowStep, colStep] = ARROW_STEPS[event.key];
        dispatch({ type: 'move', rowStep, colStep });
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    // The cleanup function: React calls it when the component goes away,
    // so we never end up with two listeners at once.
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []); // [] = set up once. `dispatch` never changes, so nothing else is needed.

  const newGame = (difficulty: Difficulty) =>
    dispatch({ type: 'newGame', puzzle: generatePuzzle(difficulty) });

  return (
    <main className="app">
      <header>
        <h1>Sudoku</h1>
        <div className="difficulty">
          {DIFFICULTIES.map((d) => (
            <button
              key={d}
              type="button"
              className={d === state.puzzle.difficulty ? 'active' : ''}
              onClick={() => newGame(d)}
            >
              {d}
            </button>
          ))}
        </div>
      </header>

      <Board
        grid={state.grid}
        notes={state.notes}
        givens={state.puzzle.puzzle}
        selected={state.selected}
        conflicts={conflicts}
        onSelect={(index) => dispatch({ type: 'select', index })}
      />

      {state.won ? (
        <div className="win">
          <p>You solved it!</p>
          <button type="button" onClick={() => newGame(state.puzzle.difficulty)}>
            New game
          </button>
        </div>
      ) : (
        <>
          <Toolbar
            canUndo={state.past.length > 0}
            canRedo={state.future.length > 0}
            noteMode={state.noteMode}
            onUndo={() => dispatch({ type: 'undo' })}
            onRedo={() => dispatch({ type: 'redo' })}
            onToggleNotes={() => dispatch({ type: 'toggleNoteMode' })}
          />
          <NumberPad
            grid={state.grid}
            noteMode={state.noteMode}
            onDigit={(digit) => dispatch({ type: 'enter', digit })}
            onErase={() => dispatch({ type: 'erase' })}
          />
        </>
      )}

      <p className="hint">
        Click a cell, then type 1–9. Arrows move, Backspace erases, N toggles notes, Ctrl+Z
        undoes.
      </p>
    </main>
  );
}
