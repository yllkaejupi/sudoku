import { generatePuzzle } from '../logic/generator';
import type { Difficulty, Puzzle } from '../logic/types';
import type { GenerateRequest } from './generator.worker';

interface GenerateResponse {
  id: number;
  puzzle: Puzzle;
}

/** A request that's still waiting for its puzzle. */
interface Pending {
  difficulty: Difficulty;
  finish: (puzzle: Puzzle) => void;
}

let worker: Worker | null = null;
let nextId = 0;
const pending = new Map<number, Pending>();

function getWorker(): Worker | null {
  if (worker !== null) return worker;
  try {
    // This exact `new URL(..., import.meta.url)` pattern is how Vite finds
    // the worker file and bundles it separately.
    worker = new Worker(new URL('./generator.worker.ts', import.meta.url), { type: 'module' });

    worker.onmessage = (event: MessageEvent<GenerateResponse>) => {
      const { id, puzzle } = event.data;
      pending.get(id)?.finish(puzzle);
      pending.delete(id);
    };

    worker.onerror = () => {
      // If the worker breaks, stop using it and make the waiting puzzles on
      // the page instead, so the game never gets stuck.
      worker = null;
      for (const request of pending.values()) {
        request.finish(generatePuzzle(request.difficulty));
      }
      pending.clear();
    };

    return worker;
  } catch {
    return null; // workers not available: fall back to the page
  }
}

/**
 * Makes a puzzle in the background and returns a Promise: a value that
 * arrives later. `await generateInBackground('hard')` waits for it without
 * freezing the page.
 */
export function generateInBackground(difficulty: Difficulty): Promise<Puzzle> {
  const w = getWorker();
  if (w === null) return Promise.resolve(generatePuzzle(difficulty));

  return new Promise((resolve) => {
    const id = nextId++;
    pending.set(id, { difficulty, finish: resolve });
    const request: GenerateRequest = { id, difficulty };
    w.postMessage(request);
  });
}
