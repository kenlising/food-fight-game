/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Small math and geometry helpers used across the whole game.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const distXY = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }; // sqrt: much quicker than Math.hypot, and called a lot
export const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
/** Visual-only randomness (sparks, shake). Game rules use the seeded rng instead. */
export const rnd = (a, b) => a + Math.random() * (b - a);

/** Returns [x, y] scaled to length 1, or [0, 0] for a zero vector. */
export function unit(x, y) {
  const l = Math.hypot(x, y);
  return l > 0 ? [x / l, y / l] : [0, 0];
}

/** Removes, in place, every item for which test returns true. */
export function removeWhere(list, test) {
  for (let i = list.length - 1; i >= 0; i--) if (test(list[i])) list.splice(i, 1);
}

/** Closest point on a rectangle {x, y, w, h} to a point. */
export const closestOnRect = (r, x, y) => [clamp(x, r.x, r.x + r.w), clamp(y, r.y, r.y + r.h)];

export const circleHitsRect = (r, x, y, radius) => {
  const [cx, cy] = closestOnRect(r, x, y);
  return (x - cx) ** 2 + (y - cy) ** 2 < radius * radius;
};

/** True when the segment A→B passes through the rectangle (slab test). */
export function segmentHitsRect(ax, ay, bx, by, r) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dy = by - ay;
  const edges = [[-dx, ax - r.x], [dx, r.x + r.w - ax], [-dy, ay - r.y], [dy, r.y + r.h - ay]];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return true;
}

/** True when the segment A→B passes within radius of point P. */
export function segmentNearPoint(ax, ay, bx, by, px, py, radius) {
  const vx = bx - ax, vy = by - ay, len2 = vx * vx + vy * vy || 1;
  const t = clamp(((px - ax) * vx + (py - ay) * vy) / len2, 0, 1);
  return (ax + vx * t - px) ** 2 + (ay + vy * t - py) ** 2 < radius * radius;
}
