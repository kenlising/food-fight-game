/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The marching-ant ring. It waits, then shrinks toward the next (smaller) circle.
// Anyone outside it takes damage that grows with each phase. The final circle
// slowly closes all the way, so two animals hiding from each other can't stall a match.
import { MAP_SIZE, RING } from '../core/config.js';
import { clamp, lerp, distXY } from '../shared/math.js';

const LAST_PHASE = RING.radii.length - 1;

export function createRing(rng) {
  const mid = MAP_SIZE / 2, r = RING.radii[0];
  const ring = { x: mid, y: mid, r, from: { x: mid, y: mid, r }, next: { x: mid, y: mid, r }, phase: 0, shrinking: false, timer: RING.firstWait };
  planNext(ring, rng);
  return ring;
}

export const isFinalCircle = (ring) => ring.phase >= LAST_PHASE;

export function planNext(ring, rng) {
  if (isFinalCircle(ring)) {
    ring.next = { x: ring.x, y: ring.y, r: ring.r };
    return;
  }
  const r = RING.radii[ring.phase + 1], a = rng.angle(), off = rng.range(0, (ring.r - r) * 0.7);
  ring.next = {
    r,
    x: clamp(ring.x + Math.cos(a) * off, 300, MAP_SIZE - 300),
    y: clamp(ring.y + Math.sin(a) * off, 300, MAP_SIZE - 300),
  };
}

export function updateRing(ring, rng, dt) {
  ring.timer -= dt;
  if (!ring.shrinking) {
    if (ring.timer <= 0 && isFinalCircle(ring)) ring.r = Math.max(0, ring.r - RING.closeSpeed * dt);
    if (ring.timer <= 0 && !isFinalCircle(ring)) {
      ring.shrinking = true;
      ring.timer = RING.shrinkTime;
      ring.from = { x: ring.x, y: ring.y, r: ring.r };
    }
    return;
  }
  const k = 1 - Math.max(0, ring.timer) / RING.shrinkTime;
  ring.x = lerp(ring.from.x, ring.next.x, k);
  ring.y = lerp(ring.from.y, ring.next.y, k);
  ring.r = lerp(ring.from.r, ring.next.r, k);
  if (ring.timer <= 0) {
    ring.phase++;
    ring.shrinking = false;
    ring.timer = Math.max(RING.minWait, RING.firstWait + 2 - ring.phase * 2);
    planNext(ring, rng);
  }
}

export const isOutside = (ring, x, y, margin = 0) => distXY(x, y, ring.x, ring.y) > ring.r - margin;
export const stormDps = (ring) => RING.baseDps + ring.phase * RING.dpsPerPhase;

export function ringStatus(ring) {
  if (isFinalCircle(ring)) return { text: ring.timer <= 0 ? 'Final circle: closing!' : 'Final circle', urgent: true };
  if (ring.shrinking) return { text: 'Ants are marching!', urgent: true };
  return { text: `Ants march in ${Math.ceil(Math.max(0, ring.timer))}s`, urgent: false };
}
