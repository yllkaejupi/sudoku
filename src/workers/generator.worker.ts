/**
 * Runs in a Web Worker, so generating a hard puzzle never blocks the page.
 * Receives { id, difficulty } and replies with { id, puzzle }.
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