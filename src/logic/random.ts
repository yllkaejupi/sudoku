/** A function that returns a random number in [0, 1), like Math.random. */
export type Rng = () => number;

/**
 * A seeded random number generator (the "mulberry32" algorithm).
 * The same seed always produces the same sequence of numbers. That lets us:
 *  - write tests that get the same puzzle every run
 *  - later, make a "daily puzzle" that's identical for everyone (seed = date)
 */
export function createRng(seed: number): Rng {
  let state = seed >>> 0; // force to an unsigned 32-bit integer
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Returns a shuffled copy (Fisher-Yates). The original array isn't changed. */
export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
