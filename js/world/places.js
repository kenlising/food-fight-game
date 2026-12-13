/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Named places that give the field a shape: villages (the theme's buildings round a plaza, with
// extra food in the middle), groves (trees grown close together, or a field of boulders where a
// place has no trees), and dirt paths joining them that bend round the cliffs. The paths are kept
// clear of props, so they make easy routes. Only the layout lives here; map.js puts things down.
import { PLACES, CLIFF } from '../core/config.js';
import { distXY } from '../shared/math.js';

// Food-themed place names (made up for the game): a village is a sitio or barrio, as small
// settlements are called in the Philippines.
export const PLACE_NAMES = {
  village: ['Sitio Mangga', 'Barrio Saging', 'Sitio Bayabas', 'Barrio Niyog', 'Sitio Kalamansi', 'Barrio Ube', 'Sitio Malunggay',
    'Barrio Langka', 'Sitio Santol', 'Barrio Kamote', 'Sitio Pinya', 'Barrio Sampalok', 'Sitio Atis', 'Barrio Papaya'],
  grove: ['Mango Grove', 'Shady Grove', 'Firefly Grove', 'Banana Grove', 'Old Grove', 'Whispering Grove', 'Deep Grove', 'Bird Song Grove'],
  rocks: ['Boulder Field', 'Rocky Rise', 'Stone Garden', 'Tumble Rocks', 'Giant’s Marbles', 'Pebble Flats', 'Rolling Stones', 'Big Rock Gap',
    'Granite Garden', 'Pebble Hollow', 'Cobble Corner', 'Lookout Rocks'],
};
PLACE_NAMES.grove.push('Rattan Grove', 'Bamboo Grove', 'Parrot Grove', 'Cool Shade Grove', 'Hidden Grove', 'Monkey Grove', 'Dewdrop Grove', 'Sunbeam Grove');
PLACE_NAMES.village.push('Sitio Guyabano', 'Barrio Chico', 'Sitio Duhat', 'Barrio Rambutan', 'Sitio Lanzones', 'Barrio Dalandan');

/** How far x, y is from the segment a–b. */
export function distToSegment(x, y, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len2)) : 0;
  return Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t));
}

/** How far x, y is from the nearest path's middle line (Infinity with no paths). */
export function pathDistance(paths, x, y) {
  let best = Infinity;
  for (const p of paths) for (let i = 1; i < p.pts.length; i++) best = Math.min(best, distToSegment(x, y, p.pts[i - 1], p.pts[i]));
  return best;
}

/** The named place x, y is in, or null. */
export const placeAt = (places, x, y) => (places || []).find((p) => distXY(p.x, p.y, x, y) < p.r) || null;

const mesaRoom = (m) => m.r * 1.25 + CLIFF.ramp + 60;

/**
 * Picks spots for villages and groves: far from each other, from the field's edge and from the
 * cliffs. clear(x, y, r): is that circle free of what's already down (secret rooms). count(n):
 * n per solo-sized field, scaled by area. clusterKind: 'grove', 'rocks' or null (nothing to cluster).
 * landmarks: places already down (the big landmark buildings), which the new ones keep away from.
 */
export function planPlaces(rng, size, mesas, clear, count, clusterKind, landmarks = []) {
  const places = [...landmarks], names = { village: [...PLACE_NAMES.village], grove: [...PLACE_NAMES[clusterKind] || []] };
  const takeName = (kind) => names[kind].splice(rng.int(0, names[kind].length - 1), 1)[0] || 'Somewhere';
  const pick = (kind, r, gap, margin) => {
    for (let tries = 0; tries < 60; tries++) {
      const x = rng.range(margin, size - margin), y = rng.range(margin, size - margin);
      if (mesas.some((m) => distXY(m.x, m.y, x, y) < mesaRoom(m) + r)) continue;
      if (places.some((p) => distXY(p.x, p.y, x, y) < p.r + r + gap)) continue;
      if (!clear(x, y, kind === 'village' ? PLACES.plaza + 120 : 60)) continue;
      places.push({ kind, x, y, r, name: takeName(kind) });
      return;
    }
  };
  for (let i = 0; i < count(PLACES.villages); i++) pick('village', PLACES.villageR, PLACES.gap, PLACES.villageR + 120);
  if (clusterKind) for (let i = 0; i < count(PLACES.groves); i++) pick('grove', rng.range(...PLACES.groveR), PLACES.gap * 0.6, 400);
  return places;
}

/** A path from a to b, bent out round any cliff in the way. */
function route(a, b, mesas, size) {
  const pts = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
  for (let pass = 0; pass < 3; pass++) {
    let bent = false;
    for (let i = 1; i < pts.length && !bent; i++) {
      const p = pts[i - 1], q = pts[i];
      for (const m of mesas) {
        const room = mesaRoom(m);
        if (distToSegment(m.x, m.y, p, q) >= room) continue;
        // step out sideways from the cliff's middle, on the side the path already leans to
        const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
        const side = (m.x - p.x) * nx + (m.y - p.y) * ny > 0 ? -1 : 1, out = room + 90;
        const x = Math.max(120, Math.min(size - 120, m.x + nx * side * out)), y = Math.max(120, Math.min(size - 120, m.y + ny * side * out));
        pts.splice(i, 0, { x, y });
        bent = true;
        break;
      }
    }
    if (!bent) break;
  }
  return { pts, w: PLACES.pathWidth };
}

/**
 * Paths joining every place: the shortest network that reaches them all (so no place is left
 * out), plus one extra link between villages, so there's more than one way round.
 */
export function planPaths(places, mesas, size) {
  if (places.length < 2) return [];
  const inTree = [0], edges = [], d = (i, j) => distXY(places[i].x, places[i].y, places[j].x, places[j].y);
  while (inTree.length < places.length) {
    let best = null;
    for (const i of inTree) for (let j = 0; j < places.length; j++) if (!inTree.includes(j) && (!best || d(i, j) < best[2])) best = [i, j, d(i, j)];
    inTree.push(best[1]);
    edges.push(best);
  }
  const linked = (i, j) => edges.some(([a, b]) => (a === i && b === j) || (a === j && b === i));
  let extra = null;
  for (let i = 0; i < places.length; i++) {
    for (let j = i + 1; j < places.length; j++) {
      if (places[i].kind !== 'village' || places[j].kind !== 'village' || linked(i, j)) continue;
      if (!extra || d(i, j) < extra[2]) extra = [i, j, d(i, j)];
    }
  }
  if (extra) edges.push(extra);
  return edges.map(([i, j]) => route(places[i], places[j], mesas, size));
}

/** Circles along every path, so nothing solid is put down on one. */
export function pathClearance(paths) {
  const out = [];
  for (const p of paths) {
    for (let i = 1; i < p.pts.length; i++) {
      const a = p.pts[i - 1], b = p.pts[i], steps = Math.ceil(distXY(a.x, a.y, b.x, b.y) / 45);
      for (let s = 0; s <= steps; s++) out.push({ x: a.x + ((b.x - a.x) * s) / steps, y: a.y + ((b.y - a.y) * s) / steps, c: p.w / 2 });
    }
  }
  return out;
}
