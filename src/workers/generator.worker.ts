/**
 * This file runs in a Web Worker: a separate background thread with no
 * access to the page. Its only job is to make puzzles, so the page stays
 * responsive while a hard puzzle takes a moment to generate.
 *
 * Workers talk to the page by sending messages back and forth.
 */
import { generatePuzzle } from '../logic/generator';
import type { Difficulty } from '../logic/types';

export interface GenerateRequest {
  /** Matches each answer to the request it belongs to. */
  id: number;
  difficulty: Difficulty;
}

self.onmessage = (event: MessageEvent<GenerateRequest>) => {
  const { id, difficulty } = event.data;
  self.postMessage({ id, puzzle: generatePuzzle(difficulty) });
};
