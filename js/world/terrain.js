/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Hills and slopes. The rules stay on a flat 2D field, but every spot has a ground height, kept
// in a grid of heights (one every TERRAIN.cell pixels) and read between the grid points.
// What height changes:
//   - walking uphill is slower and downhill a little quicker;
//   - a hilltop between two animals blocks sight and thrown food (like a wall), so a hill is cover;
//   - throwing from higher ground hits harder.
// Each place shapes its hills its own way (theme.terrain): cone-shaped hills, low dunes, stepped
// terraces, or a volcano's long slope. Ground under buildings, walls and mats is levelled, and
// the field's edge is flat so it meets the scenery around it.
import { TERRAIN, CLIFF } from '../core/config.js';
import { angleDiff, clamp, distXY, lerp } from '../shared/math.js';

const smooth = (t) => t * t * (3 - 2 * t);
const bump = (d, r) => (d >= r ? 0 : (Math.cos((Math.PI * d) / r) + 1) / 2);

/** One hill's height at distance d from its middle, in the place's style. */
function hillShape(style, d, r, h) {
  if (style === 'cone') return h * Math.pow(Math.max(0, 1 - d / r), 1.35) * (0.6 + 0.4 * bump(d, r));
  if (style === 'terrace') { // flat steps with short steep risers, like rice terraces
    const v = bump(d, r) * h, step = h / 4, k = v / step, base = Math.floor(k);
    return (base + smooth(clamp((k - base - 0.75) / 0.25, 0, 1))) * step;
  }
  return h * bump(d, r); // dune, ridge: soft rounded swells
}

// ---- cliffs: raised plateaus (mesas) with sheer sides and one ramp up ----
/** Plans a mesa at a spot: its height, a wobbly edge and which way its ramp faces. */
export function planMesa(rng, x, y, r = rng.range(...CLIFF.radius)) {
  return { x, y, r, h: rng.range(...CLIFF.mesaHeight), ramp: rng.angle(), wob: [rng.range(0.06, 0.14), rng.angle(), rng.range(0.03, 0.07), rng.angle()] };
}
/** The mesa's edge radius in a direction (a little wobbly, so it looks natural). */
export const mesaEdge = (m, a) => m.r * (1 + m.wob[0] * Math.sin(3 * a + m.wob[1]) + m.wob[2] * Math.sin(5 * a + m.wob[3]));
/** Is this direction from the mesa's middle along its ramp? */
export const onRamp = (m, a) => Math.abs(angleDiff(a, m.ramp)) < CLIFF.rampHalf;
/** A mesa's ground height at a point: flat on top, a gentle ramp down one side, a sheer drop elsewhere. */
export function mesaHeight(m, x, y) {
  const d = distXY(x, y, m.x, m.y), a = Math.atan2(y - m.y, x - m.x), edge = mesaEdge(m, a);
  if (d <= edge) return m.h;
  if (onRamp(m, a)) return m.h * Math.max(0, 1 - (d - edge) / CLIFF.ramp);
  return 0;
}
/** Is a point inside a mesa's cliff (its top plus the rock face around it)? */
const inCliff = (m, x, y) => distXY(x, y, m.x, m.y) < mesaEdge(m, Math.atan2(y - m.y, x - m.x)) + CLIFF.foot;

/**
 * Stops an animal walking up a cliff face from below. Coming off the top, or up the ramp, is fine.
 * (ox, oy) is where it was a moment ago; it slides along the cliff when it can.
 */
export function keepOffCliffs(world, f, ox, oy) {
  const t = world.terrain;
  if (!t?.mesas?.length) return;
  const blocked = (x, y) => t.mesas.some((m) => inCliff(m, x, y) && !inCliff(m, ox, oy) && heightAt(t, ox, oy) < m.h - CLIFF.below);
  if (!blocked(f.x, f.y)) return;
  if (!blocked(f.x, oy)) f.y = oy;
  else if (!blocked(ox, f.y)) f.x = ox;
  else { f.x = ox; f.y = oy; }
}

/**
 * Builds the height grid. flats: places to level ({ x, y, w, h } rectangles), with pad pixels of
 * slope around them. mesas: plateaus from planMesa. Returns { cell, n, h (Float32Array of n*n heights), max, mesas }.
 */
export function makeTerrain(rng, theme, size, flats = [], mesas = []) {
  const look = theme.terrain || { style: 'dune', hills: 0 };
  const cell = TERRAIN.cell, n = Math.ceil(size / cell) + 1, h = new Float32Array(n * n);
  const area = (size / 2600) ** 2, hills = [];
  for (let i = 0; i < Math.round(look.hills * area); i++) {
    hills.push({ x: rng.range(0.08, 0.92) * size, y: rng.range(0.08, 0.92) * size, r: rng.range(...look.radius), h: rng.range(...look.height) });
  }
  if (look.volcano) { // one great slope rising toward a corner of the field
    const a = rng.angle();
    hills.push({ x: size / 2 + Math.cos(a) * size * 0.62, y: size / 2 + Math.sin(a) * size * 0.62, r: size * 0.75, h: look.volcano, style: 'cone' });
  }
  // each hill only touches the grid points under it; where hills overlap, the higher one wins
  for (const hill of hills) {
    const i0 = Math.max(0, Math.floor((hill.x - hill.r) / cell)), i1 = Math.min(n - 1, Math.ceil((hill.x + hill.r) / cell));
    const j0 = Math.max(0, Math.floor((hill.y - hill.r) / cell)), j1 = Math.min(n - 1, Math.ceil((hill.y + hill.r) / cell));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const d = distXY(i * cell, j * cell, hill.x, hill.y);
        if (d < hill.r) h[j * n + i] = Math.max(h[j * n + i], hillShape(hill.style || look.style, d, hill.r, hill.h));
      }
    }
  }
  // the field's rim is flat, so it meets the scenery around it
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const rim = Math.min(i * cell, j * cell, size - i * cell, size - j * cell);
      h[j * n + i] *= smooth(clamp((rim - TERRAIN.rim) / TERRAIN.rim, 0, 1));
    }
  }
  const terrain = { cell, n, h, max: 0, mesas, base: null, near: null };
  for (const f of flats) level(terrain, f);
  if (mesas.length) addMesas(terrain, mesas);
  terrain.max = h.reduce((m, v) => Math.max(m, v), 0);
  return terrain;
}

/**
 * Raises the plateaus. The grid is too coarse for a sheer cliff, so the grid's cliff sits one cell
 * inside the true edge (hidden behind the rock the renderer draws), while the rules read the exact
 * height near cliffs: base keeps the ground without plateaus, and near marks each grid cell close to
 * a cliff with that plateau's number.
 */
function addMesas(t, mesas) {
  const { cell, n, h } = t, cells = n - 1;
  t.base = h.slice();
  t.near = new Int16Array(cells * cells).fill(-1);
  mesas.forEach((m, k) => {
    const reach = m.r * 1.25 + CLIFF.ramp + cell * 2;
    const i0 = Math.max(0, Math.floor((m.x - reach) / cell)), i1 = Math.min(n - 1, Math.ceil((m.x + reach) / cell));
    const j0 = Math.max(0, Math.floor((m.y - reach) / cell)), j1 = Math.min(n - 1, Math.ceil((m.y + reach) / cell));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x = i * cell, y = j * cell, d = distXY(x, y, m.x, m.y), a = Math.atan2(y - m.y, x - m.x), edge = mesaEdge(m, a);
        const top = d <= edge - cell ? m.h : onRamp(m, a) ? m.h * clamp(1 - (d - edge) / CLIFF.ramp, 0, 1) : 0;
        h[j * n + i] = Math.max(h[j * n + i], top);
        if (i < cells && j < cells) {
          const cx = x + cell / 2, cy = y + cell / 2, dc = distXY(cx, cy, m.x, m.y), ac = Math.atan2(cy - m.y, cx - m.x), ec = mesaEdge(m, ac);
          const ramp = Math.abs(angleDiff(ac, m.ramp)) < CLIFF.rampHalf + 0.25 && dc < ec + CLIFF.ramp + cell;
          if ((dc > ec - cell * 2 && dc < ec + cell * 2) || ramp) t.near[j * cells + i] = k;
        }
      }
    }
  });
}

/** Levels the ground under a rectangle to its average height, sloping back over pad pixels. */
function level(terrain, { x, y, w, h: hh, pad = TERRAIN.pad }) {
  const { cell, n, h } = terrain;
  const target = (heightAt(terrain, x, y) + heightAt(terrain, x + w, y) + heightAt(terrain, x, y + hh) + heightAt(terrain, x + w, y + hh) + heightAt(terrain, x + w / 2, y + hh / 2)) / 5;
  const i0 = Math.max(0, Math.floor((x - pad) / cell)), i1 = Math.min(n - 1, Math.ceil((x + w + pad) / cell));
  const j0 = Math.max(0, Math.floor((y - pad) / cell)), j1 = Math.min(n - 1, Math.ceil((y + hh + pad) / cell));
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const px = i * cell, py = j * cell;
      const dx = Math.max(x - px, 0, px - x - w), dy = Math.max(y - py, 0, py - y - hh), d = Math.hypot(dx, dy);
      const k = d <= 0 ? 1 : 1 - smooth(clamp(d / pad, 0, 1));
      h[j * n + i] = lerp(h[j * n + i], target, k);
    }
  }
}

/** Ground height at a field point, read smoothly between grid points. */
export function heightAt(terrain, x, y) {
  if (!terrain) return 0;
  const { cell, n, h } = terrain, gx = clamp(x / cell, 0, n - 1.001), gy = clamp(y / cell, 0, n - 1.001);
  const i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j, k = j * n + i;
  const m = terrain.near ? terrain.near[j * (n - 1) + i] : -1;
  if (m >= 0) { // near a cliff: the exact edge, not the coarse grid
    const b = terrain.base;
    return Math.max(lerp(lerp(b[k], b[k + 1], fx), lerp(b[k + n], b[k + n + 1], fx), fy), mesaHeight(terrain.mesas[m], x, y));
  }
  return lerp(lerp(h[k], h[k + 1], fx), lerp(h[k + n], h[k + n + 1], fx), fy);
}

/** Ground height under a field point of this world (0 on a flat field). */
export const groundAt = (world, x, y) => heightAt(world.terrain, x, y);

/** How much a step from (x, y) along (dx, dy) climbs, per pixel (positive = uphill). */
export function slopeAlong(world, x, y, dx, dy) {
  if (!world.terrain) return 0;
  const step = 12;
  return (groundAt(world, x + dx * step, y + dy * step) - groundAt(world, x, y)) / step;
}

/** Walking speed on a slope: slower uphill, a little faster downhill. */
export function slopeSpeed(world, x, y, dx, dy) {
  const s = slopeAlong(world, x, y, dx, dy);
  return s > 0 ? 1 - Math.min(TERRAIN.uphillMax, s * TERRAIN.uphill) : 1 + Math.min(TERRAIN.downhillMax, -s * TERRAIN.downhill);
}

/**
 * Does a hill block the straight line between two points, each seen from za and zb above
 * the ground? Checks the ground along the line against the line between the two eye heights.
 */
export function hillBetween(world, ax, ay, bx, by, za = TERRAIN.eye, zb = TERRAIN.eye) {
  const t = world.terrain;
  if (!t || !t.max) return false;
  const ha = groundAt(world, ax, ay) + za, hb = groundAt(world, bx, by) + zb;
  if (t.max < Math.min(ha, hb)) return false; // nothing on the field reaches that high
  const len = distXY(ax, ay, bx, by), steps = Math.ceil(len / t.cell);
  for (let s = 1; s < steps; s++) {
    const k = s / steps;
    if (groundAt(world, ax + (bx - ax) * k, ay + (by - ay) * k) > lerp(ha, hb, k)) return true;
  }
  return false;
}

/** Damage multiplier for hitting t from src's height: higher ground hits harder. */
export function highGround(world, src, t) {
  if (!world.terrain || !src || src === t) return 1;
  return groundAt(world, src.x, src.y) - groundAt(world, t.x, t.y) >= TERRAIN.highGround ? TERRAIN.highGroundBonus : 1;
}
