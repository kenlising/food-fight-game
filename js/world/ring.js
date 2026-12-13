/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The marching-ant ring. It waits, then shrinks toward the next (smaller) circle.
// Anyone outside it takes damage that grows with each phase. The final circle
// slowly closes all the way, so two animals hiding from each other can't stall a match.
import { MAP_SIZE, RING, FIGHTER } from '../core/config.js';
import { clamp, lerp, distXY } from '../shared/math.js';

const LAST_PHASE = RING.radii.length - 1;
export const RING_WARN = 10; // seconds of red warning before the ants march

/**
 * size: the field's width. On a bigger field every circle is bigger and the ants march for longer.
 * The first circle sits a little off the middle, and every circle after it lands somewhere new
 * inside the last one, so no two matches close in on the same spot.
 */
export function createRing(rng, size = MAP_SIZE) {
  const scale = size / MAP_SIZE, r = RING.radii[0] * scale, a = rng.angle(), off = rng.range(0, RING.firstOffset) * size;
  const x = size / 2 + Math.cos(a) * off, y = size / 2 + Math.sin(a) * off;
  const ring = { x, y, r, from: { x, y, r }, next: { x, y, r }, phase: 0, shrinking: false, timer: RING.firstWait * Math.max(1, scale ** RING.timeGrowth), size, scale };
  planNext(ring, rng);
  return ring;
}

export const isFinalCircle = (ring) => ring.phase >= LAST_PHASE;
/** Big fields shrink more slowly, so there's time to walk across. */
const shrinkTime = (ring) => RING.shrinkTime * Math.max(1, ring.scale ** RING.timeGrowth);

export function planNext(ring, rng) {
  if (isFinalCircle(ring)) {
    ring.next = { x: ring.x, y: ring.y, r: ring.r };
    return;
  }
  // anywhere inside the current circle (most of the way out, as often as not), but not hanging off the field
  const r = RING.radii[ring.phase + 1] * ring.scale, a = rng.angle(), off = rng.range(RING.drift[0], RING.drift[1]) * (ring.r - r);
  const margin = Math.min(r * 0.6, ring.size / 2);
  ring.next = {
    r,
    x: clamp(ring.x + Math.cos(a) * off, margin, ring.size - margin),
    y: clamp(ring.y + Math.sin(a) * off, margin, ring.size - margin),
  };
}

export function updateRing(ring, rng, dt) {
  ring.timer -= dt;
  if (!ring.shrinking) {
    if (ring.timer <= 0 && isFinalCircle(ring)) ring.r = Math.max(0, ring.r - RING.closeSpeed * dt);
    if (ring.timer <= 0 && !isFinalCircle(ring)) {
      ring.shrinking = true;
      ring.timer = shrinkTime(ring);
      ring.from = { x: ring.x, y: ring.y, r: ring.r };
    }
    return;
  }
  const k = 1 - Math.max(0, ring.timer) / shrinkTime(ring);
  ring.x = lerp(ring.from.x, ring.next.x, k);
  ring.y = lerp(ring.from.y, ring.next.y, k);
  ring.r = lerp(ring.from.r, ring.next.r, k);
  if (ring.timer <= 0) {
    ring.phase++;
    ring.shrinking = false;
    ring.timer = Math.max(RING.minWait, RING.firstWait - ring.phase * RING.waitDrop) * Math.max(1, ring.scale ** RING.timeGrowth);
    planNext(ring, rng);
  }
}

export const isOutside = (ring, x, y, margin = 0) => distXY(x, y, ring.x, ring.y) > ring.r - margin;
export const stormDps = (ring) => (RING.baseDps + ring.phase * RING.dpsPerPhase) * FIGHTER.hpScale;

export function ringStatus(ring) {
  if (isFinalCircle(ring)) return { text: ring.timer <= 0 ? 'Final circle: closing!' : 'Final circle', urgent: true };
  if (ring.shrinking) return { text: 'Ants are marching!', urgent: true };
  return { text: `Ants march in ${Math.ceil(Math.max(0, ring.timer))}s`, urgent: ring.timer <= RING_WARN }; // the last seconds before they march are red
}
