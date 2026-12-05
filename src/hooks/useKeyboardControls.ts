import { useEffect } from 'react';
import type { GameAction } from '../logic/game';

// Which arrow key moves the selection which way: [row step, column step].
const ARROW_STEPS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/** Turns key presses anywhere on the page into game actions. */
export function useKeyboardControls(dispatch: (action: GameAction) => void) {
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
      } else if (key === 'h') {
        dispatch({ type: 'hint' });
      } else if (key === 'escape') {
        dispatch({ type: 'closeHint' });
      } else if (key === 'p') {
        dispatch({ type: 'togglePause' });
      } else if (event.key in ARROW_STEPS) {
        event.preventDefault(); // stop the arrow keys from scrolling the page
        const [rowStep, colStep] = ARROW_STEPS[event.key];
        dispatch({ type: 'move', rowStep, colStep });
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    // Remove the listener on unmount, so there's never more than one.
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dispatch]); // dispatch from useReducer never changes, so this runs once.
}