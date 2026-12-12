/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Finding a way around walls for CPU animals. Most of the time a bot just walks straight at
// where it wants to go; when a wall is in the way (it's inside a room, or behind a building) or
// it gets stuck, it plans a short route on a grid around nearby walls, props and cliff faces,
// and follows the route's corners out through a doorway or round the ramp.
import { angleDiff, clamp, distXY, segmentHitsRect, circleHitsRect } from '../shared/math.js';
import { mesaEdge, groundAt } from '../world/terrain.js';
import { CLIFF } from '../core/config.js';

const CELL = 32; // grid cell size (px): a doorway (74 px) is two cells wide
const REACH = 760; // plans at most this far ahead; farther goals are walked toward in stages
const MARGIN = 260; // the grid reaches this far past the bot and the goal, room to walk round a wall
const MAX_NODES = 6000; // gives up rather than search forever
const RIM_CLEAR = 16; // routes keep this far off a cliff face, so animals don't scrape along it
const inCliff = (m, x, y) => distXY(x, y, m.x, m.y) < mesaEdge(m, Math.atan2(y - m.y, x - m.x)) + CLIFF.foot;

/** Does a wall stand on the straight line from the fighter to (x, y)? (Fake secret-room walls don't count.) */
export function wallBetween(world, ax, ay, bx, by) {
  return world.walls.some((w) => !w.fake && segmentHitsRect(ax, ay, bx, by, w));
}

/**
 * Can the fighter walk straight to (bx, by)? No wall in the way, and no climbing a cliff face
 * (stepping onto a plateau only works where the ground is already nearly as high: its ramp).
 */
function walkable(world, f, bx, by) {
  if (wallBetween(world, f.x, f.y, bx, by)) return false;
  const steps = Math.ceil(distXY(f.x, f.y, bx, by) / 16);
  for (const m of world.terrain?.mesas || []) {
    if (distXY(m.x, m.y, (f.x + bx) / 2, (f.y + by) / 2) > m.r * 1.3 + CLIFF.foot + distXY(f.x, f.y, bx, by) / 2) continue;
    let px = f.x, py = f.y, inside = inCliff(m, px, py);
    for (let i = 1; i <= steps; i++) {
      const x = f.x + ((bx - f.x) * i) / steps, y = f.y + ((by - f.y) * i) / steps, now = inCliff(m, x, y);
      if (now && !inside && groundAt(world, px, py) < m.h - CLIFF.below) return false;
      [px, py, inside] = [x, y, now];
    }
  }
  return true;
}

/** A little binary heap of grid cells, smallest score first. */
function heap() {
  const ids = [], keys = [];
  return {
    get size() { return ids.length; },
    push(id, k) {
      let i = ids.length;
      ids.push(id); keys.push(k);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (keys[p] <= k) break;
        ids[i] = ids[p]; keys[i] = keys[p]; i = p;
      }
      ids[i] = id; keys[i] = k;
    },
    pop() {
      const top = ids[0], lastId = ids.pop(), lastK = keys.pop(), n = ids.length;
      if (n) {
        let i = 0;
        for (;;) {
          const l = i * 2 + 1, r = l + 1;
          let m = i, mk = lastK;
          if (l < n && keys[l] < mk) [m, mk] = [l, keys[l]];
          if (r < n && keys[r] < mk) [m, mk] = [r, keys[r]];
          if (m === i) break;
          ids[i] = ids[m]; keys[i] = keys[m]; i = m;
        }
        ids[i] = lastId; keys[i] = lastK;
      }
      return top;
    },
  };
}

/**
 * Plans a route from the fighter toward (tx, ty). Returns a list of corner points to walk through
 * (the last one is the goal, or the reachable spot nearest it), or null when there's no way.
 */
export function findPath(world, f, tx, ty) {
  // far goals: plan toward a stage on the way
  const d = distXY(f.x, f.y, tx, ty);
  if (d > REACH) [tx, ty] = [f.x + ((tx - f.x) / d) * REACH, f.y + ((ty - f.y) / d) * REACH];
  let x0 = Math.min(f.x, tx) - MARGIN, y0 = Math.min(f.y, ty) - MARGIN, x1 = Math.max(f.x, tx) + MARGIN, y1 = Math.max(f.y, ty) + MARGIN;
  // a goal up on a plateau: take in the whole plateau and its ramp, so the way up is on the grid
  for (const m of world.terrain?.mesas || []) {
    if (!inCliff(m, tx, ty) || (inCliff(m, f.x, f.y) && groundAt(world, f.x, f.y) >= m.h - CLIFF.below)) continue;
    const out = m.r * 1.3 + CLIFF.ramp + 60;
    [x0, y0, x1, y1] = [Math.min(x0, m.x - out), Math.min(y0, m.y - out), Math.max(x1, m.x + out), Math.max(y1, m.y + out)];
  }
  [x0, y0, x1, y1] = [clamp(x0, 0, world.size), clamp(y0, 0, world.size), clamp(x1, 0, world.size), clamp(y1, 0, world.size)];
  const cols = Math.max(1, Math.ceil((x1 - x0) / CELL)), rows = Math.max(1, Math.ceil((y1 - y0) / CELL));
  const r = f.r * 0.9;
  // only the walls, props and cliffs near the grid matter
  const walls = world.walls.filter((w) => !w.fake && w.x < x1 + r && w.y < y1 + r && w.x + w.w > x0 - r && w.y + w.h > y0 - r);
  const props = world.obstacles.filter((o) => o.x + o.c + r > x0 && o.y + o.c + r > y0 && o.x - o.c - r < x1 && o.y - o.c - r < y1);
  const mesas = (world.terrain?.mesas || []).filter((m) => {
    const out = m.r * 1.3 + CLIFF.foot;
    return m.x + out > x0 && m.y + out > y0 && m.x - out < x1 && m.y - out < y1;
  });
  // a cliff only blocks from below: already up on a mesa (or on its ramp), its top is open ground
  const here = groundAt(world, f.x, f.y);
  const upOn = mesas.filter((m) => inCliff(m, f.x, f.y) && here >= m.h - CLIFF.below);
  const blockedMemo = new Int8Array(cols * rows); // 0 unknown, 1 open, 2 blocked
  const blocked = (id) => {
    if (blockedMemo[id]) return blockedMemo[id] === 2;
    const cx = x0 + (id % cols + 0.5) * CELL, cy = y0 + (Math.floor(id / cols) + 0.5) * CELL;
    let hit = cx < r || cy < r || cx > world.size - r || cy > world.size - r;
    for (let i = 0; !hit && i < walls.length; i++) hit = circleHitsRect(walls[i], cx, cy, r);
    for (let i = 0; !hit && i < props.length; i++) hit = distXY(props[i].x, props[i].y, cx, cy) < props[i].c + r;
    for (let i = 0; !hit && i < mesas.length; i++) {
      const m = mesas[i];
      if (upOn.includes(m)) continue;
      // only the rim (the cliff face) blocks: the top beyond it is open ground, reached up the ramp
      const a = Math.atan2(cy - m.y, cx - m.x), dm = distXY(cx, cy, m.x, m.y), edge = mesaEdge(m, a);
      hit = dm < edge + CLIFF.foot + RIM_CLEAR && dm > edge - CELL * 1.5 && Math.abs(angleDiff(a, m.ramp)) > CLIFF.rampHalf - 0.05;
    }
    blockedMemo[id] = hit ? 2 : 1;
    return hit;
  };
  const cellOf = (x, y) => clamp(Math.floor((y - y0) / CELL), 0, rows - 1) * cols + clamp(Math.floor((x - x0) / CELL), 0, cols - 1);
  const start = cellOf(f.x, f.y), goal = cellOf(tx, ty);
  const gx = goal % cols, gy = Math.floor(goal / cols);
  const guess = (id) => Math.hypot(id % cols - gx, Math.floor(id / cols) - gy);
  const cost = new Float32Array(cols * rows).fill(Infinity), from = new Int32Array(cols * rows).fill(-1);
  const open = heap();
  cost[start] = 0;
  open.push(start, guess(start));
  let best = start, bestGuess = guess(start), seen = 0;
  while (open.size && seen++ < MAX_NODES) {
    const id = open.pop();
    if (id === goal) { best = id; break; }
    const h = guess(id);
    if (h < bestGuess) [best, bestGuess] = [id, h];
    const x = id % cols, y = Math.floor(id / cols);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const n = ny * cols + nx;
        if (blocked(n)) continue;
        // no cutting a corner past a wall
        if (dx && dy && (blocked(y * cols + nx) || blocked(ny * cols + x))) continue;
        const c = cost[id] + (dx && dy ? 1.414 : 1);
        if (c >= cost[n]) continue;
        cost[n] = c;
        from[n] = id;
        open.push(n, c + guess(n));
      }
    }
  }
  if (best === start) return null;
  const reached = best === goal;
  const cells = [];
  for (let id = best; id !== start && id >= 0; id = from[id]) cells.push(id);
  cells.reverse();
  // keep only the corners: where the route turns
  const pts = [];
  for (let i = 0; i < cells.length; i++) {
    const a = cells[i - 1] ?? start, b = cells[i], c = cells[i + 1];
    const turn = c === undefined || (b - a) !== (c - b);
    if (turn) pts.push({ x: x0 + (b % cols + 0.5) * CELL, y: y0 + (Math.floor(b / cols) + 0.5) * CELL });
  }
  if (reached) pts[pts.length - 1] = { x: tx, y: ty };
  pts.reached = reached;
  return pts;
}

/** Has this bot lately found no way to (x, y)? */
export const gaveUpOn = (world, b, x, y) => Boolean(b.unreachable?.some((u) => u.until > world.time && distXY(u.x, u.y, x, y) < 40));

/**
 * Where a bot should actually head to reach `dest`: straight there when the way is open, else the
 * next corner of a planned route. Plans only now and then (b.navWait), so many bots stay cheap.
 */
export function steerToward(world, f, b, dest, dt) {
  b.navWait = (b.navWait ?? 0) - dt;
  if (b.needPath) b.path = null; // stuck while following a route: it was wrong, plan again
  const p = b.path;
  // drop a route that leads somewhere else now, or is done
  if (p && (distXY(p.dest.x, p.dest.y, dest.x, dest.y) > 120 || !p.pts.length || p.time <= 0)) b.path = null;
  if (b.path) b.path.time -= dt;
  const blockedAhead = b.needPath || (b.navWait <= 0 && !walkable(world, f, dest.x, dest.y));
  if (!b.path && blockedAhead && b.navWait <= 0) {
    b.navWait = 0.8;
    b.needPath = false;
    const pts = findPath(world, f, dest.x, dest.y);
    if (pts) b.path = { dest: { x: dest.x, y: dest.y }, pts, time: 6 };
    // a goal close by that no route reaches (up a cliff with the ramp out of sight, walled in): give up on it for a while
    if ((!pts || !pts.reached) && distXY(f.x, f.y, dest.x, dest.y) <= REACH) {
      b.unreachable = (b.unreachable || []).filter((u) => u.until > world.time).slice(-5);
      b.unreachable.push({ x: dest.x, y: dest.y, until: world.time + 12 });
    }
  } else if (b.navWait <= 0) b.navWait = 0.8;
  if (!b.path) return dest;
  const pts = b.path.pts;
  while (pts.length > 1 && distXY(f.x, f.y, pts[0].x, pts[0].y) < CELL * 0.75) pts.shift();
  // at the end of a route that stopped short of the goal: plan the next stretch from here
  if (pts.length === 1 && distXY(f.x, f.y, pts[0].x, pts[0].y) < CELL * 0.75) {
    b.path = null;
    b.needPath = true;
    b.navWait = Math.min(b.navWait, 0.25);
    return dest;
  }
  // skip ahead to a later corner when nothing stands in the way
  if (pts.length > 1 && walkable(world, f, pts[1].x, pts[1].y)) pts.shift();
  return pts[0];
}
