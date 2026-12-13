/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Builds a themed field from a seed: props, cover, walls, secret rooms with a fake
// wall, and burrow pairs. Also answers questions about it: is this spot free,
// can A see B, push this animal out of anything solid.
import { MAP_SIZE, FIGHTER, SECRETS, TERRAIN, CLIFF, PLACES } from '../core/config.js';
import { TAU, clamp, distXY, circleHitsRect, closestOnRect, segmentHitsRect } from '../shared/math.js';
import { THEMES } from './themes.js';
import { makeBuilding, BUILDINGS } from './buildings.js';
import { makeTerrain, hillBetween, planMesa, mesaEdge, onRamp } from './terrain.js';
import { planPlaces, planPaths, pathClearance } from './places.js';

const EDGE = 140;
const SPAWN_CLEARANCE = 70;

/**
 * Where everyone starts: teams spread evenly around a big circle, teammates side by side.
 * Returns one { x, y, team } per fighter, team by team.
 */
export function spawnSpots({ teams, teamSize }, size, offset) {
  const mid = size / 2, radius = FIGHTER.spawnRadius * (size / MAP_SIZE), out = [];
  for (let t = 0; t < teams; t++) {
    const a = offset + (t / teams) * TAU, cx = mid + Math.cos(a) * radius, cy = mid + Math.sin(a) * radius;
    for (let j = 0; j < teamSize; j++) {
      // the first animal stands in the middle, the rest in a small circle around it
      const b = a + (j / Math.max(1, teamSize - 1)) * TAU, d = j ? FIGHTER.spawnGap : 0;
      out.push({ x: cx + Math.cos(b) * d, y: cy + Math.sin(b) * d, team: t });
    }
  }
  return out;
}

/** A random spot whose circle of radius r (+pad) touches no blocker circle or wall. */
export function freeSpot(rng, map, r, pad, tries = 80) {
  for (let i = 0; i < tries; i++) {
    const x = rng.range(EDGE, map.size - EDGE), y = rng.range(EDGE, map.size - EDGE);
    if (isClear(map, x, y, r + pad)) return { x, y };
  }
  return null;
}

export const isClear = (map, x, y, r) =>
  map.obstacles.every((o) => distXY(o.x, o.y, x, y) > o.c + r) &&
  map.walls.every((w) => !circleHitsRect(w, x, y, r)) &&
  (map.reserved || []).every((o) => distXY(o.x, o.y, x, y) > o.c + r);

/** A small room of 4 walls; one side is a fake wall you can walk through. */
function buildRoom(rng, cx, cy) {
  const s = SECRETS.roomSize, t = SECRETS.wallThickness, x = cx - s / 2, y = cy - s / 2;
  const sides = [
    { x, y, w: s, h: t }, { x, y: y + s - t, w: s, h: t },
    { x, y, w: t, h: s }, { x: x + s - t, y, w: t, h: s },
  ];
  const fake = rng.int(0, 3);
  return sides.map((w, i) => ({ ...w, fake: i === fake, found: false }));
}

function looseWall(rng, map) {
  const long = rng.range(160, 260), t = SECRETS.wallThickness, flat = rng.chance(0.5);
  const spot = freeSpot(rng, map, long / 2 + 10, 40);
  if (!spot) return null;
  return { x: spot.x - (flat ? long : t) / 2, y: spot.y - (flat ? t : long) / 2, w: flat ? long : t, h: flat ? t : long, fake: false, found: false };
}

/** spawns: from spawnSpots. size: the field's width. Bigger fields get more of everything, by area. */
export function generateMap(rng, themeId, spawns, size = MAP_SIZE) {
  const theme = THEMES[themeId], area = (size / MAP_SIZE) ** 2, more = (n) => Math.round(n * area);
  const map = { size, obstacles: [], walls: [], cover: [], burrows: [], decor: [], rooms: [], buildings: [], reserved: [], places: [], paths: [] };
  map.reserved = spawns.map((p) => ({ x: p.x, y: p.y, c: SPAWN_CLEARANCE }));
  // cliffs first: raised plateaus with sheer sides, kept clear of buildings and spawn points
  const mesas = [];
  for (let i = 0; i < more(theme.terrain?.mesas || 0); i++) {
    const r = rng.range(...CLIFF.radius), spot = freeSpot(rng, map, r * 1.2 + 60, CLIFF.ramp * 0.6);
    if (!spot) continue;
    const m = planMesa(rng, spot.x, spot.y, r);
    mesas.push(m);
    map.reserved.push({ ...spot, c: r * 1.2 + CLIFF.ramp * 0.5 });
    for (const k of [0.35, 0.7, 1.05]) { // and its ramp stays clear, so nothing is built on the slope or blocks the way up
      const d = r * 1.15 + CLIFF.ramp * k;
      map.reserved.push({ x: m.x + Math.cos(m.ramp) * d, y: m.y + Math.sin(m.ramp) * d, c: 95 });
    }
  }

  for (let i = 0; i < more(SECRETS.rooms); i++) {
    const spot = freeSpot(rng, map, SECRETS.roomSize * 0.75, 60);
    if (!spot) continue;
    map.walls.push(...buildRoom(rng, spot.x, spot.y));
    map.rooms.push(spot);
    map.reserved.push({ ...spot, c: SECRETS.roomSize * 0.72 });
  }
  // named places: villages and groves, and the paths that join them (kept clear of anything solid)
  const trees = theme.props.filter((p) => p.shape === 'tree'), rocks = theme.props.filter((p) => p.shape === 'round' && !p.look);
  const clusters = trees.length ? trees : rocks;
  // the big landmarks (a stone church, the Cagsawa ruins) go down first and are named places themselves
  const queue = [], landmarks = [];
  for (const { kind, count } of theme.buildings || []) for (let i = 0; i < more(count); i++) queue.push(kind);
  for (let i = queue.length - 1; i > 0; i--) { const j = rng.int(0, i); [queue[i], queue[j]] = [queue[j], queue[i]]; }
  const putBuilding = (kind, x, y, turned, reach) => {
    const { building, walls, posts } = makeBuilding(rng, kind, x, y, map.buildings.length, turned);
    map.buildings.push(building);
    map.walls.push(...walls);
    map.obstacles.push(...posts);
    map.reserved.push({ x, y, c: reach + 20 });
  };
  const footprint = (kind) => {
    const turned = rng.chance(0.5), probe = makeBuilding(rng, kind, 0, 0, -1, turned).building;
    return { turned, reach: Math.hypot(probe.w, probe.h) / 2 };
  };
  // a clear spot with the whole building inside the field (not just its middle)
  const buildSpot = (reach, pad) => {
    for (let tries = 0; tries < 12; tries++) {
      const spot = freeSpot(rng, map, reach, pad, 20);
      if (spot && spot.x > reach + EDGE && spot.y > reach + EDGE && spot.x < size - reach - EDGE && spot.y < size - reach - EDGE) return spot;
    }
    return null;
  };
  for (let i = queue.length - 1; i >= 0; i--) {
    const kind = queue[i], { turned, reach } = footprint(kind);
    if (reach < PLACES.landmark) continue;
    queue.splice(i, 1);
    const spot = buildSpot(reach, 60);
    if (!spot) continue;
    putBuilding(kind, spot.x, spot.y, turned, reach);
    landmarks.push({ kind: 'landmark', x: spot.x, y: spot.y, r: reach + 90, name: BUILDINGS[kind].name });
  }
  map.places = planPlaces(rng, size, mesas, (x, y, r) => isClear(map, x, y, r), more, trees.length ? 'grove' : rocks.length ? 'rocks' : null, landmarks);
  map.paths = planPaths(map.places, mesas, size);
  const villages = map.places.filter((p) => p.kind === 'village');
  map.reserved.push(...pathClearance(map.paths), ...villages.map((v) => ({ x: v.x, y: v.y, c: PLACES.plaza })));
  // the rest of the buildings go down before trees and rocks, so nothing grows inside them:
  // most round a village's plaza, the rest dotted about
  const scattered = [];
  for (const v of villages) {
    const n = rng.int(...PLACES.perVillage), a0 = rng.angle();
    for (let i = 0; i < n && queue.length; i++) {
      const kind = queue.pop(), { turned, reach } = footprint(kind);
      let placed = false;
      for (let tries = 0; tries < 4 && !placed; tries++) {
        const a = a0 + (i * Math.PI * 2) / n + rng.range(-0.3, 0.3), d = rng.range(...PLACES.ring) + tries * 45 + reach * 0.4;
        const x = v.x + Math.cos(a) * d, y = v.y + Math.sin(a) * d;
        if (x < reach + EDGE || y < reach + EDGE || x > size - reach - EDGE || y > size - reach - EDGE || !isClear(map, x, y, reach + 30)) continue;
        putBuilding(kind, x, y, turned, reach);
        placed = true;
      }
      if (!placed) scattered.push(kind);
    }
  }
  for (const kind of [...queue, ...scattered]) {
    const { turned, reach } = footprint(kind), spot = buildSpot(reach, 50);
    if (spot) putBuilding(kind, spot.x, spot.y, turned, reach);
  }
  for (let i = 0; i < more(SECRETS.looseWalls); i++) {
    const w = looseWall(rng, map);
    if (w) map.walls.push(w);
  }
  // trees (or boulders, where there are no trees) grow close together in the groves, leaving open fields between
  const groves = map.places.filter((p) => p.kind === 'grove');
  const inGrove = (r, pad) => {
    const g = rng.pick(groves);
    for (let tries = 0; tries < 6; tries++) {
      const a = rng.angle(), d = g.r * Math.sqrt(rng.next()), x = g.x + Math.cos(a) * d, y = g.y + Math.sin(a) * d;
      if (isClear(map, x, y, r + pad)) return { x, y };
    }
    return null;
  };
  for (const prop of theme.props) {
    const clustered = groves.length && clusters.includes(prop), pad = prop.shape === 'tree' ? 90 : 60;
    for (let i = 0; i < more(prop.count); i++) {
      const r = rng.range(...prop.r), c = r * prop.solid;
      const spot = (clustered && rng.chance(PLACES.groveShare) && inGrove(c, clustered ? pad * 0.45 : pad)) || freeSpot(rng, map, c, pad);
      if (spot) map.obstacles.push({ ...spot, r, c, shape: prop.shape, prop: theme.props.indexOf(prop) });
    }
  }
  for (let i = 0; i < more(26); i++) {
    const r = rng.range(50, 74), spot = (groves.length && rng.chance(0.3) && inGrove(r * 0.6, 10)) || freeSpot(rng, map, r * 0.6, 10); // some tall grass under the trees
    if (!spot) continue;
    const puffs = Array.from({ length: 6 }, (_, j) => [Math.cos((j / 6) * TAU) * r * 0.45, Math.sin((j / 6) * TAU) * r * 0.45, r * rng.range(0.45, 0.6)]);
    map.cover.push({ ...spot, r, puffs });
  }
  // places to hide around the cliffs: tall grass at the foot of the rock and up on top
  const patch = (x, y, r) => {
    if (!isClear(map, x, y, r * 0.5)) return;
    map.cover.push({ x, y, r, puffs: Array.from({ length: 6 }, (_, j) => [Math.cos((j / 6) * TAU) * r * 0.45, Math.sin((j / 6) * TAU) * r * 0.45, r * rng.range(0.45, 0.6)]) });
  };
  const keep = map.reserved;
  map.reserved = []; // the cliffs' own grass may grow on their reserved ground
  for (const m of mesas) {
    for (let k = 0; k < 3; k++) {
      let a = rng.angle();
      if (onRamp(m, a)) a += Math.PI;
      const d = mesaEdge(m, a) + CLIFF.foot + 46;
      patch(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d, rng.range(48, 64));
    }
    const a = rng.angle(), d = rng.range(0, m.r * 0.45);
    patch(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d, rng.range(50, 66));
  }
  map.reserved = keep;
  for (let i = 0; i < more(SECRETS.burrowPairs); i++) {
    const a = freeSpot(rng, map, 30, 20), b = freeSpot(rng, map, 30, 20);
    if (!a || !b || distXY(a.x, a.y, b.x, b.y) < 700) continue;
    const id = map.burrows.length;
    map.burrows.push({ ...a, pair: id + 1, found: false }, { ...b, pair: id, found: false });
  }
  map.decor = Array.from({ length: more(8) }, () => ({
    x: rng.range(200, size - 200), y: rng.range(200, size - 200), w: rng.range(180, 280), h: rng.range(140, 220), angle: rng.range(-0.6, 0.6),
  })).filter((d) => mesas.every((m) => distXY(d.x, d.y, m.x, m.y) > m.r * 1.2 + CLIFF.ramp + 200)); // no picnic mats on a cliff
  // hills last: the ground is levelled under buildings, walls, rooms and mats
  // (buildings come last, and once more with a tight edge, so a neighbour's slope can't tilt them)
  const flats = [
    ...map.walls.map((w) => ({ x: w.x, y: w.y, w: w.w, h: w.h })),
    ...map.decor.map((d) => { const r = Math.hypot(d.w, d.h) / 2 + 10; return { x: d.x - r, y: d.y - r, w: r * 2, h: r * 2 }; }), // mats are turned, so level their whole turning circle
    ...map.burrows.map((b) => ({ x: b.x - 30, y: b.y - 30, w: 60, h: 60 })),
    ...villages.map((v) => ({ x: v.x - PLACES.plaza, y: v.y - PLACES.plaza, w: PLACES.plaza * 2, h: PLACES.plaza * 2 })), // a flat village plaza
    ...map.buildings.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h })),
    ...map.buildings.map((b) => ({ x: b.x - TERRAIN.cell, y: b.y - TERRAIN.cell, w: b.w + TERRAIN.cell * 2, h: b.h + TERRAIN.cell * 2, pad: 30 })), // every grid point a corner reads from
  ];
  map.terrain = makeTerrain(rng, theme, size, flats, mesas);
  delete map.reserved;
  return map;
}

/** True when no prop or solid wall blocks the straight line from A to B. */
export function lineOfSight(world, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay, len2 = vx * vx + vy * vy || 1;
  for (const o of world.obstacles) {
    const t = clamp(((o.x - ax) * vx + (o.y - ay) * vy) / len2, 0, 1);
    if ((ax + vx * t - o.x) ** 2 + (ay + vy * t - o.y) ** 2 < (o.c - 3) ** 2) return false;
  }
  return !world.walls.some((w) => !w.fake && segmentHitsRect(ax, ay, bx, by, w)) && !hillBetween(world, ax, ay, bx, by);
}

export const inCover = (world, f) => world.cover.some((b) => distXY(b.x, b.y, f.x, f.y) < b.r - 6);
export const insideMap = (world, x, y, margin = 0) => x > margin && y > margin && x < world.size - margin && y < world.size - margin;

export function hitsSolid(world, x, y, r) {
  return world.obstacles.some((o) => distXY(o.x, o.y, x, y) < o.c + r) || world.walls.some((w) => !w.fake && circleHitsRect(w, x, y, r));
}

/** Pushes a fighter out of props and solid walls, and keeps it on the map. */
export function pushOutOfSolids(world, f) {
  for (const o of world.obstacles) {
    const dx = f.x - o.x, dy = f.y - o.y, min = f.r + o.c;
    if (dx >= min || dx <= -min || dy >= min || dy <= -min) continue; // far away: skip the square root
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < min && d > 0) {
      f.x = o.x + (dx / d) * min;
      f.y = o.y + (dy / d) * min;
    }
  }
  for (const w of world.walls) {
    if (w.fake || f.x < w.x - f.r || f.y < w.y - f.r || f.x > w.x + w.w + f.r || f.y > w.y + w.h + f.r) continue;
    const [cx, cy] = closestOnRect(w, f.x, f.y), dx = f.x - cx, dy = f.y - cy, d = Math.hypot(dx, dy);
    if (d > 0 && d < f.r) {
      f.x = cx + (dx / d) * f.r;
      f.y = cy + (dy / d) * f.r;
    } else if (d === 0) {
      // Centre is inside the wall: leave by the shortest side.
      const exits = [[f.x - w.x, -1, 0], [w.x + w.w - f.x, 1, 0], [f.y - w.y, 0, -1], [w.y + w.h - f.y, 0, 1]];
      const [depth, ex, ey] = exits.reduce((a, b) => (b[0] < a[0] ? b : a));
      f.x += ex * (depth + f.r);
      f.y += ey * (depth + f.r);
    }
  }
  f.x = clamp(f.x, f.r, world.size - f.r);
  f.y = clamp(f.y, f.r, world.size - f.r);
}
