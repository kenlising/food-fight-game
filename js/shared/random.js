/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// A seeded random number generator. The same seed always gives the same
// numbers, so every player's browser can build the identical map from one number.
import { TAU } from './math.js';

export function createRng(seed) {
  let s = seed >>> 0 || 1;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rng = {
    next,
    range: (a, b) => a + next() * (b - a),
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    chance: (p) => next() < p,
    angle: () => next() * TAU,
    sign: () => (next() < 0.5 ? -1 : 1),
    pick: (list) => list[Math.floor(next() * list.length)],
    /** Picks from items that have a weight field w. */
    weighted(items) {
      let roll = next() * items.reduce((sum, it) => sum + it.w, 0);
      for (const it of items) if ((roll -= it.w) < 0) return it;
      return items[items.length - 1];
    },
    shuffle(list) {
      const a = [...list];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
  };
  return rng;
}

/** A fresh unpredictable seed from the browser's secure random source. */
export const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
