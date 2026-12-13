/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The 3D stages, as data in each 2D theme's colours: sky, fog, sunlight, how each prop
// looks (palm, pine, chocolate hill, hut, church ruin, boulder) and the scenery outside the
// field, so there's something to see in every direction. Nothing here needs Three.js.
// Units are the field's pixels: the field's x is 3D x, its y is 3D z, and 3D y is height.
import { MAP_SIZE } from '../core/config.js';
import { createRng } from '../shared/random.js';
import { mixHex, shadeHex } from '../shared/color.js';
import { mesaEdge, onRamp, mesaHeight } from '../world/terrain.js';

export const STAGES = {
  chocolate: { sky: '#bfe6ff', fog: '#cfe7c4', hemi: ['#e8f6ff', '#6b8a3c'], sun: '#fff2d2', scenery: 'hills', path: '#c9a46a' },
  boracay: { sky: '#bdeeff', fog: '#c8eef0', hemi: ['#f0fbff', '#c8b890'], sun: '#fff8e6', scenery: 'islands', path: '#dcc898' },
  banaue: { sky: '#cfe4ef', fog: '#c4d8cc', hemi: ['#eef6ff', '#4f7a3a'], sun: '#fff0d6', scenery: 'terraces', path: '#a88a5e' },
  mayon: { sky: '#d8d4d0', fog: '#c9c0b8', hemi: ['#f2eee8', '#5a4a40'], sun: '#ffe6c8', scenery: 'volcano', path: '#9a8a78' },
  elnido: { sky: '#b8ecff', fog: '#c0ecea', hemi: ['#effbff', '#5a7a4a'], sun: '#fff6dc', scenery: 'karsts', path: '#d8c49a' },
  vigan: { sky: '#cfe6f4', fog: '#d8d4c4', hemi: ['#f4f0e8', '#7a6a4a'], sun: '#ffe8c8', scenery: 'town', path: '#b8876a' },
  batanes: { sky: '#a8d8f4', fog: '#c4dcd8', hemi: ['#eef8ff', '#5a8a3c'], sun: '#fff4dc', scenery: 'cliffs', path: '#bfae8a' },
  siargao: { sky: '#b4ecff', fog: '#c4ecea', hemi: ['#f0fbff', '#a8b07a'], sun: '#fff8e2', scenery: 'coconuts', path: '#d8c49a' },
  apo: { sky: '#c8dce4', fog: '#b8ccc0', hemi: ['#eaf2f4', '#3f5a34'], sun: '#fff0d8', scenery: 'mountains', path: '#8a6a48' },
};

export const WALL_HEIGHT = 34;

// How much taller than their footprint suggests things are drawn, so the animals (who are about as
// big as a real carabao next to them) look the right size beside houses and trees. Footprints, and so
// the rules, don't change; only heights do.
export const TALL = { building: 1.6, palm: 1.8, pine: 1.7, tree: 1.6, mangrove: 1.6, mossy: 1.6, hut: 1.4, hill: 1.5, lighthouse: 1.8 };

/**
 * Stretches parts upward by k from the ground (y = 0): heights and upright lengths grow, while
 * sideways parts (palm fronds, beams) keep their size and just move up with the rest.
 */
export function stretchY(parts, k = 1) {
  if (k === 1) return parts;
  return parts.map((q) => {
    const at = q.at && [q.at[0], q.at[1] * k, q.at[2]], size = q.size && [...q.size];
    if (q.path) return { ...q, path: q.path.map(([x, y, z]) => [x, y * k, z]) };
    if (size) {
      const upright = !q.dir || Math.abs(q.dir[1]) / (Math.hypot(...q.dir) || 1) > 0.7;
      if (upright && (q.shape === 'ball' || q.shape === 'box' || q.shape === 'pyramid' || q.shape === 'cyl' || q.shape === 'cone')) size[1] *= k;
    }
    return { ...q, at, size };
  });
}
const P = (shape, at, size, color, more = {}) => ({ shape, at, size, color, ...more });
const leanOf = (o) => ((o.x * 7 + o.y * 13) % 100) / 100 - 0.5; // a steady random lean per tree

// Trunks and solid bits are `solid` (merged, never fade); treetops are `canopy` (fade when you stand under).
const TREES = {
  palm(o, p) {
    const lean = leanOf(o) * 0.5, top = [o.x + lean * 30, 96, o.y - 6], solid = [], canopy = [];
    for (let i = 0; i < 4; i++) {
      const k = i / 4;
      solid.push(P('cyl', [o.x + lean * 30 * k * k, 96 * k, o.y - 6 * k], [o.c * 0.42 - i, 26], p.base, { dir: [lean * 0.3 * (k + 0.25), 1, -0.06] }));
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + o.x * 0.01, len = o.r * 0.62, d = [Math.cos(a), -0.32, Math.sin(a)];
      canopy.push(P('ball', [top[0] + d[0] * len * 0.5, top[1] + d[1] * len * 0.5 + 4, top[2] + d[2] * len * 0.5], [o.r * 0.16, len * 0.55, 3], i % 2 ? p.top : p.light, { dir: d, normal: [0, 1, 0] }));
    }
    for (let i = 0; i < 3; i++) canopy.push(P('ball', [top[0] + Math.cos(i * 2.1) * 7, top[1] - 4, top[2] + Math.sin(i * 2.1) * 7], [6, 6, 6], '#7a4a24'));
    return { solid, canopy };
  },
  pine(o, p) {
    const solid = [P('cyl', [o.x, 0, o.y], [o.c * 0.4, 40], p.base)];
    const canopy = [[0.95, 30, 50], [0.75, 58, 44], [0.5, 84, 38]].map(([k, y, h], i) => P('cone', [o.x, y, o.y], [o.r * k, h], i % 2 ? p.light : p.top));
    return { solid, canopy };
  },
  mangrove(o, p) { // a trunk standing up on arching stilt roots, under a dark leafy crown
    const solid = [P('cyl', [o.x, 16, o.y], [o.c * 0.4, 40], p.base)];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + o.x * 0.01, rx = Math.cos(a) * o.c * 1.1, rz = Math.sin(a) * o.c * 1.1;
      solid.push(P('cyl', [o.x + rx, 0, o.y + rz], [2.5, Math.hypot(rx, 22, rz)], p.base, { dir: [-rx, 22, -rz], line: false }));
    }
    const canopy = [P('ball', [o.x, 62, o.y], [o.r * 0.9, o.r * 0.5, o.r * 0.9], p.top), P('ball', [o.x - o.r * 0.3, 74, o.y + o.r * 0.2], [o.r * 0.5, o.r * 0.32, o.r * 0.5], p.light)];
    return { solid, canopy };
  },
  mossy(o, p) { // a gnarled cloud-forest tree, furry with moss, with moss hanging from its branches
    const solid = [P('cyl', [o.x, 0, o.y], [o.c * 0.5, 56], p.base), P('ball', [o.x, 22, o.y + o.c * 0.35], [o.c * 0.42, 14, o.c * 0.3], p.light, { line: false })];
    const canopy = [
      P('ball', [o.x, 70, o.y], [o.r * 0.9, o.r * 0.55, o.r * 0.9], p.top),
      P('ball', [o.x + o.r * 0.3, 86, o.y - o.r * 0.2], [o.r * 0.5, o.r * 0.35, o.r * 0.5], p.light),
      ...[0, 1, 2, 3, 4].map((i) => { const a = i * 1.26 + 0.4; return P('cone', [o.x + Math.cos(a) * o.r * 0.7, 58, o.y + Math.sin(a) * o.r * 0.7], [6, 24], p.light, { dir: [0, -1, 0], line: false }); }),
    ];
    return { solid, canopy };
  },
  tree(o, p) {
    return { solid: [P('cyl', [o.x, 0, o.y], [o.c * 0.45, 50], p.base)], canopy: [P('ball', [o.x, 66, o.y], [o.r, o.r * 0.7, o.r], p.top)] };
  },
};

const SOLIDS = {
  hill(o, p) { // a Chocolate Hill: a tall rounded mound, grassy at the foot, brown above
    return [
      P('ball', [o.x, 0, o.y], [o.c * 1.02, o.c * 0.42, o.c * 1.02], '#6ea43c'),
      P('ball', [o.x, 0, o.y], [o.c * 0.82, o.c * 1.25, o.c * 0.82], p.base),
      P('ball', [o.x - o.c * 0.22, o.c * 0.82, o.y - o.c * 0.2], [o.c * 0.3, o.c * 0.3, o.c * 0.3], p.top, { line: false }),
    ];
  },
  hut(o, p) { // walls on stilts under a thatched roof
    const w = o.c * 1.7, d = o.c * 1.4, out = [];
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) out.push(P('cyl', [o.x + sx * w * 0.42, 0, o.y + sz * d * 0.42], [3, 16], '#4a3220'));
    out.push(P('box', [o.x, 30, o.y], [w, 28, d], p.base));
    out.push(P('box', [o.x, 26, o.y + d / 2 + 0.6], [w * 0.22, 20, 1], '#4a3220', { line: false }));
    out.push(P('pyramid', [o.x, 42, o.y], [o.c * 1.5, 50, o.c * 1.3], mixHex(p.top, '#d8b46a', 0.35))); // thatch
    out.push(P('pyramid', [o.x, 40, o.y], [o.c * 1.58, 8, o.c * 1.38], shadeHex(p.top, 0.85), { line: false })); // the eaves
    return out;
  },
  ruin(o, p) { // a broken stone church wall with an arch, after the 1814 eruption
    const w = o.c * 2, cols = [62, 78, 48, 70, 40], out = [];
    cols.forEach((h, i) => out.push(P('box', [o.x - w / 2 + (w / cols.length) * (i + 0.5), h / 2, o.y], [w / cols.length + 0.5, h, 16], i % 2 ? p.base : shadeHex(p.base, 0.93))));
    out.push(P('box', [o.x, 22, o.y + 8.6], [o.c * 0.6, 44, 1], '#3a2a22', { line: false }));
    out.push(P('ball', [o.x, 44, o.y + 8.6], [o.c * 0.3, o.c * 0.3, 0.6], '#3a2a22', { line: false }));
    out.push(P('box', [o.x - w * 0.3, 40, o.y + 8.4], [w * 0.2, 5, 1], p.top, { line: false }));
    out.push(P('box', [o.x + w * 0.3, 52, o.y + 8.4], [w * 0.2, 5, 1], p.top, { line: false }));
    out.push(P('box', [o.x - w / 2 + 8, 20, o.y - 22], [16, 40, 36], p.base));
    return out;
  },
  karst(o, p) { // a sheer limestone pillar with jungle clinging to its ledges and top
    const c = o.c, dark = shadeHex(p.base, 0.86);
    return [
      P('cyl', [o.x, 0, o.y], [c, c * 1.6], p.base),
      P('cyl', [o.x + c * 0.15, c * 1.6, o.y - c * 0.1], [c * 0.78, c * 1.1], dark),
      P('cone', [o.x - c * 0.05, c * 2.7, o.y - c * 0.05], [c * 0.6, c * 0.9], p.base),
      P('ball', [o.x + c * 0.15, c * 2.75, o.y - c * 0.1], [c * 0.5, c * 0.28, c * 0.5], p.top, { line: false }),
      P('ball', [o.x - c * 0.7, c * 1.55, o.y + c * 0.35], [c * 0.4, c * 0.22, c * 0.4], p.top, { line: false }),
    ];
  },
  jar(o, p) { // a burnay: a big round clay jar
    const c = o.c;
    return [
      P('ball', [o.x, c * 0.9, o.y], [c, c * 0.95, c], p.base),
      P('cyl', [o.x, c * 1.7, o.y], [c * 0.45, c * 0.35], shadeHex(p.base, 0.85)),
      P('cyl', [o.x, c * 2.02, o.y], [c * 0.55, c * 0.12], p.top, { line: false }),
    ];
  },
  calesa(o, p) { // a horse-drawn calesa: a little carriage on two big wheels under a canopy
    const c = o.c, out = [
      P('box', [o.x, c * 0.95, o.y], [c * 1.6, c * 0.8, c * 1.2], p.base),
      P('box', [o.x, c * 1.95, o.y], [c * 1.8, c * 0.12, c * 1.36], p.top),
    ];
    for (const s of [-1, 1]) {
      out.push(P('cyl', [o.x, c * 0.7, o.y + s * c * 0.62], [c * 0.7, 4], p.top, { dir: [0, 0, s] }));
      out.push(P('cyl', [o.x, c * 0.7, o.y + s * c * 0.64], [c * 0.2, 5], '#2a2a2e', { dir: [0, 0, s], line: false }));
      for (const k of [-1, 1]) out.push(P('cyl', [o.x + k * c * 0.75, c * 1.3, o.y + s * c * 0.55], [2, c * 0.65], '#2a2a2e', { line: false }));
      out.push(P('cyl', [o.x + c * 0.8, c * 0.85, o.y + s * c * 0.35], [2.5, c * 1.3], '#6b4423', { dir: [1, -0.15, 0], line: false }));
    }
    return out;
  },
  lighthouse(o, p) { // a tall white stone lighthouse on the hills, like Basco's
    const c = o.c;
    return [
      P('cyl', [o.x, 0, o.y], [c, c * 4], p.base),
      ...[1.2, 2.6].map((k) => P('cyl', [o.x, c * k, o.y], [c * 1.03, c * 0.35], shadeHex(p.base, 0.88), { line: false })),
      P('cyl', [o.x, c * 4, o.y], [c * 1.15, c * 0.15], p.top),
      P('cyl', [o.x, c * 4.15, o.y], [c * 0.62, c * 0.7], '#fff4b8'),
      P('cone', [o.x, c * 4.85, o.y], [c * 0.8, c * 0.7], p.top),
    ];
  },
  cow(o, p) { // a brown cow grazing on the hillside
    const c = o.c, out = [
      P('ball', [o.x, c * 1.1, o.y], [c * 1.2, c * 0.72, c * 0.8], p.base),
      P('ball', [o.x + c * 1.1, c * 1.35, o.y], [c * 0.5, c * 0.46, c * 0.44], p.base),
      P('ball', [o.x + c * 1.48, c * 1.22, o.y], [c * 0.24, c * 0.22, c * 0.3], p.top, { line: false }),
      P('ball', [o.x - c * 0.2, c * 1.55, o.y + c * 0.35], [c * 0.42, c * 0.2, c * 0.3], '#f4f0e8', { line: false }),
      ...[-1, 1].map((s) => P('cone', [o.x + c * 1.12, c * 1.7, o.y + s * c * 0.24], [c * 0.07, c * 0.25], '#e8e0cc', { dir: [0, 1, s * 0.8], line: false })),
    ];
    for (const sx of [-0.7, 0.7]) for (const sz of [-0.42, 0.42]) out.push(P('cyl', [o.x + sx * c, 0, o.y + sz * c], [c * 0.16, c * 0.62], shadeHex(p.base, 0.8)));
    return out;
  },
  vent(o, p) { // a sulfur vent: a yellow crusted mound with steam puffing out
    const c = o.c;
    return [
      P('ball', [o.x, 0, o.y], [c, c * 0.5, c], p.base),
      P('ball', [o.x + c * 0.3, c * 0.25, o.y - c * 0.2], [c * 0.45, c * 0.3, c * 0.45], p.top, { line: false }),
      P('cyl', [o.x, c * 0.38, o.y], [c * 0.35, c * 0.14], '#5a5040', { line: false }),
      ...[[-0.2, 0.9, 0.16], [0.15, 1.5, 0.12], [-0.05, 2.1, 0.09]].map(([dx, y, r]) => P('ball', [o.x + dx * c, c * y, o.y + dx * c * 0.5], [c * r, c * 0.42, c * r], '#eef0ea', { line: false })), // thin wisps of steam
    ];
  },
  surfboards(o, p) { // a rack of colourful surfboards
    const c = o.c, out = [P('box', [o.x, c * 0.15, o.y], [c * 2, c * 0.3, c * 0.8], p.base), P('box', [o.x, c * 1.5, o.y - c * 0.22], [c * 2.1, c * 0.12, c * 0.12], p.base)];
    ['#e8503a', '#2f9fd8', '#f2c94c', '#4cc38a'].forEach((col, i) => out.push(P('ball', [o.x - c * 0.75 + i * c * 0.5, c * 1.15, o.y], [c * 0.2, c * 1.05, c * 0.08], col)));
    return out;
  },
  round(o, p) {
    return [
      P('ball', [o.x, o.c * 0.2, o.y], [o.c, o.c * 0.8, o.c], p.base),
      P('ball', [o.x - o.c * 0.25, o.c * 0.72, o.y - o.c * 0.25], [o.c * 0.45, o.c * 0.3, o.c * 0.45], p.top, { line: false }),
    ];
  },
  crate(o, p) {
    return [P('box', [o.x, o.c * 0.6, o.y], [o.c * 2, o.c * 1.2, o.c * 1.7], p.base), P('box', [o.x, o.c * 1.2, o.y], [o.c * 2 - 4, 2, o.c * 1.7 - 4], p.top, { line: false })];
  },
};

/** One prop: { solid: parts that never change, canopy: parts that fade when you stand under them }. */
export function propParts(o, p) {
  const k = TALL[p.look || (o.shape === 'tree' ? 'tree' : '')] || 1;
  if (o.shape === 'tree') {
    const { solid, canopy } = (TREES[p.look] || TREES.tree)(o, p);
    return { solid: stretchY(solid, k), canopy: stretchY(canopy, k) };
  }
  return { solid: stretchY((SOLIDS[p.look] || SOLIDS[o.shape] || SOLIDS.round)(o, p), k), canopy: [] };
}

/** A wall: a solid block with posts along its top (bamboo poles, or stones on terrace walls). */
export function wallParts(w, wall) {
  const long = Math.max(w.w, w.h), across = w.w >= w.h, n = Math.max(2, Math.round(long / 22)), out = [
    P('box', [w.x + w.w / 2, WALL_HEIGHT / 2, w.y + w.h / 2], [w.w, WALL_HEIGHT, w.h], wall.color),
  ];
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n, x = across ? w.x + w.w * k : w.x + w.w / 2, z = across ? w.y + w.h / 2 : w.y + w.h * k;
    out.push(P('cyl', [x, WALL_HEIGHT - 4, z], [Math.min(w.w, w.h) * 0.38, 8 + (i % 2) * 3], wall.top, { line: false }));
  }
  return out;
}

/**
 * A plateau's rock cliffs: slabs of rock all round its edge (but not across its ramp), more down
 * both sides of the ramp, and a few fallen boulders at the foot. gy(x, z) reads the ground height.
 */
export function cliffParts(m, color, gy, foot = 22) {
  const out = [], n = Math.max(12, Math.round((Math.PI * 2 * m.r) / 46)), dark = shadeHex(color, 0.86), light = shadeHex(color, 1.08);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (onRamp(m, a)) continue;
    const e = mesaEdge(m, a), x = m.x + Math.cos(a) * (e - 12), z = m.y + Math.sin(a) * (e - 12);
    const base = gy(m.x + Math.cos(a) * (e + foot + 12), m.y + Math.sin(a) * (e + foot + 12)) - 24, top = m.h + 2 + ((i * 37) % 5);
    out.push(P('box', [x, (top + base) / 2, z], [(Math.PI * 2 * e) / n + 12, top - base, 64], i % 3 === 0 ? dark : i % 3 === 1 ? color : light, { dir: [0, 1, 0], normal: [Math.cos(a), 0, Math.sin(a)] }));
    if (i % 4 === 1) { // a ledge sticking out partway up
      const ly = base + (top - base) * (0.35 + ((i * 13) % 5) * 0.08);
      out.push(P('box', [x + Math.cos(a) * 36, ly, z + Math.sin(a) * 36], [(Math.PI * 2 * e) / n * 0.7, 10, 14], light, { dir: [0, 1, 0], normal: [Math.cos(a), 0, Math.sin(a)], line: false }));
    }
    if (i % 5 === 2) out.push(P('ball', [m.x + Math.cos(a) * (e + foot + 26), base + 30, m.y + Math.sin(a) * (e + foot + 26)], [20, 15, 18], dark));
  }
  for (const s of [-1, 1]) { // the ramp's sheer sides
    const a = m.ramp + s * 0.3, along = [Math.cos(a), Math.sin(a)], side = [-Math.sin(a) * s, Math.cos(a) * s];
    for (let d = mesaEdge(m, a); ; d += 36) {
      const px = m.x + along[0] * d + side[0] * 6, pz = m.y + along[1] * d + side[1] * 6, h = mesaHeight(m, m.x + along[0] * d - side[0] * 20, m.y + along[1] * d - side[1] * 20);
      if (h < 8) break;
      const base = gy(px + side[0] * 30, pz + side[1] * 30) - 20;
      out.push(P('box', [px, (h + 2 + base) / 2, pz], [40, h + 2 - base, 18], d % 72 < 36 ? color : dark, { dir: [0, 1, 0], normal: [side[0], 0, side[1]] }));
    }
  }
  return out;
}

/** A grass or bush patch from its puffs: dark puffs, light tops, little flowers or grains. */
export const coverParts = (b, cover) => [
  ...b.puffs.map(([px, py, pr]) => P('ball', [b.x + px, pr * 0.35, b.y + py], [pr, pr * 0.75, pr], cover.color)),
  ...b.puffs.map(([px, py, pr]) => P('ball', [b.x + px - pr * 0.15, pr * 0.75, b.y + py - pr * 0.2], [pr * 0.6, pr * 0.4, pr * 0.6], cover.light, { line: false })),
  ...b.puffs.map(([px, py, pr]) => P('ball', [b.x + px * 0.7, pr * 1.02, b.y + py * 0.7], [3.5, 3.5, 3.5], cover.dots, { line: false })),
];

/** The low border around a field size across. */
export const edgeParts = (color, size = MAP_SIZE) => [
  [size / 2, -8, size + 32, 16], [size / 2, size + 8, size + 32, 16],
  [-8, size / 2, 16, size], [size + 8, size / 2, 16, size],
].map(([x, z, w, d]) => P('box', [x, 3, z], [w, 6, d], color));

// ---- scenery outside the field ----
/** Spots in a band around the field; a bigger field gets more of them, by its edge length. */
function ringSpots(rng, count, near, far, size) {
  const out = [];
  for (let i = 0; i < Math.round(count * (size / MAP_SIZE)); i++) {
    const side = i % 4, along = rng.range(-far, size + far), away = rng.range(near, far);
    out.push(side === 0 ? [along, -away] : side === 1 ? [along, size + away] : side === 2 ? [-away, along] : [size + away, along]);
  }
  return out;
}

const SCENERY = {
  hills(theme, rng, size) { // more Chocolate Hills rolling away in every direction
    return ringSpots(rng, 56, 120, 1100, size).flatMap(([x, z]) => {
      const c = rng.range(60, 130);
      return SOLIDS.hill({ x, y: z, c }, { base: rng.chance(0.5) ? '#9a6a3a' : '#8a7a3a', top: '#c08a50' });
    });
  },
  islands(theme, rng, size) { // little sandbars with palms out in the turquoise water
    return ringSpots(rng, 18, 250, 1100, size).flatMap(([x, z]) => {
      const r = rng.range(50, 110), palm = { look: 'palm', base: '#8a6038', top: '#3f9c4a', light: '#6cc46a' }, o = { x, y: z, r: 54, c: 22 };
      const tree = TREES.palm(o, palm);
      return [P('ball', [x, -6, z], [r, 12, r * 0.8], '#f7f0de'), ...tree.solid, ...tree.canopy];
    });
  },
  terraces(theme, rng, size) { // rice terraces stepping up the mountains around the field
    const out = [];
    for (let step = 0; step < 6; step++) {
      const gap = 90 + step * 120, h = 26 + step * 30, color = step % 2 ? '#7cbf52' : '#6aae44';
      for (const [x, z, w, d] of [
        [size / 2, -gap, size + gap * 2, 110], [size / 2, size + gap, size + gap * 2, 110],
        [-gap, size / 2, 110, size + gap * 2], [size + gap, size / 2, 110, size + gap * 2],
      ]) out.push(P('box', [x, h / 2 - 10, z], [w, h, d], color, { line: step === 0 }));
    }
    for (const [x, z] of ringSpots(rng, 30, 160, 800, size)) out.push(...TREES.pine({ x, y: z, r: 50, c: 20 }, { base: '#6b4423', top: '#2f6e3a', light: '#4c9a52' }).canopy);
    return out;
  },
  karsts(theme, rng, size) { // more limestone pillars standing in the lagoon all around
    return ringSpots(rng, 40, 140, 1100, size).flatMap(([x, z]) => SOLIDS.karst({ x, y: z, c: rng.range(70, 170) }, { base: rng.chance(0.5) ? '#6a6a64' : '#5a5a56', top: '#4f8f44' }));
  },
  town(theme, rng, size) { // the old town's houses and acacia trees around the field
    return ringSpots(rng, 40, 120, 900, size).flatMap(([x, z]) => (rng.chance(0.7)
      ? townHouse(x, z, rng.range(80, 140), rng.range(70, 110))
      : (({ solid, canopy }) => [...solid, ...canopy])(TREES.tree({ x, y: z, r: 60, c: 24 }, { base: '#6b4423', top: '#4f8a3a' }))));
  },
  cliffs(theme, rng, size) { // green hills rolling down to grey sea cliffs all around
    return ringSpots(rng, 44, 120, 1100, size).flatMap(([x, z]) => {
      const c = rng.range(120, 260);
      return [P('cyl', [x, -30, z], [c * 0.95, 40], '#8a8676'), P('ball', [x, 10, z], [c, c * 0.42, c], rng.chance(0.5) ? '#7cc456' : '#6ab44a')];
    });
  },
  coconuts(theme, rng, size) { // the coconut forest stretching away inland
    const palm = { look: 'palm', base: '#8a6038', top: '#3f9c4a', light: '#6cc46a' };
    return ringSpots(rng, 28, 100, 1000, size).flatMap(([x, z]) => {
      const t = TREES.palm({ x, y: z, r: rng.range(48, 64), c: 22 }, palm);
      return [...t.solid, ...t.canopy];
    });
  },
  mountains(theme, rng, size) { // Apo's summit to the north, steaming, and forested ridges all around
    const out = [
      P('cone', [size / 2, -40, -1800], [1500, 2100], '#4e7a44'),
      P('cone', [size / 2, 1500, -1800], [420, 560], '#8a8470', { line: false }),
      P('ball', [size / 2 - 80, 2080, -1780], [110, 70, 110], '#f4f2ea', { line: false }),
    ];
    for (const [x, z] of ringSpots(rng, 36, 150, 1000, size)) {
      const c = rng.range(140, 300);
      out.push(P('cone', [x, -20, z], [c, c * 1.3], rng.chance(0.5) ? '#4f8a44' : '#3f7a3a'));
    }
    return out;
  },
  volcano(theme, rng, size) { // Mayon's near-perfect cone to the north, with lava rocks all around
    const out = [
      P('cone', [size / 2, -40, -1700], [1500, 1900], '#7a7068'),
      P('cone', [size / 2, 1300, -1700], [430, 560], '#a49a90', { line: false }),
      P('ball', [size / 2 + 60, 1920, -1700], [120, 70, 120], '#e8e4e0', { line: false }),
      P('ball', [size / 2 + 200, 2010, -1660], [90, 50, 90], '#f2eeea', { line: false }),
    ];
    for (const [x, z] of ringSpots(rng, 40, 100, 900, size)) {
      const c = rng.range(30, 70);
      out.push(...SOLIDS.round({ x, y: z, c }, { base: '#4e4644', top: '#6e6462' }));
    }
    return out;
  },
};

/** A plain Spanish-era town house for the scenery: stone below, wood above, a tile roof. */
const townHouse = (x, z, w, d) => [
  P('box', [x, 30, z], [w, 60, d], '#e8dcc4'),
  P('box', [x, 78, z], [w + 10, 36, d + 10], '#7a4a2a'),
  P('pyramid', [x, 96, z], [(w / 2 + 12) / 0.707, 50, (d / 2 + 12) / 0.707], '#b0482e'),
];

/** The scenery outside a field size across, always the same for the same theme and size. */
export function sceneryParts(themeId, theme, size = MAP_SIZE) {
  const stage = STAGES[themeId] || STAGES.chocolate;
  const parts = (SCENERY[stage.scenery] || (() => []))(theme, createRng(themeId.length * 977 + 13), size);
  return stage.scenery === 'coconuts' || stage.scenery === 'islands' ? stretchY(parts, TALL.palm) : parts; // palms out there are as tall as palms in here
}


// ---- a small round model of each map, for the menu preview ----
const BACKDROPS = {
  hills: () => [[-150, -140, 70], [0, -175, 85], [150, -140, 65]].flatMap(([x, z, c]) => SOLIDS.hill({ x, y: z, c }, { base: '#9a6a3a', top: '#c08a50' })),
  islands: (theme) => [P('cyl', [0, -30, 0], [330, 22], theme.outside, { line: false }), P('cyl', [0, -12, 0], [262, 10], '#7fd4dc', { line: false })],
  terraces: () => [0, 1, 2].map((i) => P('box', [0, 10 + i * 22, -150 - i * 34], [440 - i * 60, 20 + i * 44, 40], i % 2 ? '#7cbf52' : '#6aae44')),
  karsts: () => [[-150, -140, 48], [10, -175, 58], [150, -130, 42]].flatMap(([x, z, c]) => SOLIDS.karst({ x, y: z, c }, { base: '#6a6a64', top: '#4f8f44' })),
  town: () => [[-140, -150, 100], [20, -175, 120], [165, -130, 90]].flatMap(([x, z, w]) => townHouse(x, z, w, 70)),
  cliffs: () => [[-150, -140, 90], [10, -175, 110], [150, -130, 80]].map(([x, z, c]) => P('ball', [x, 0, z], [c, c * 0.45, c * 0.6], '#7cc456')),
  coconuts: () => [[-150, -140], [0, -170], [150, -140], [-80, -185], [80, -185]].flatMap(([x, z]) => {
    const t = TREES.palm({ x, y: z, r: 56, c: 22 }, { base: '#8a6038', top: '#3f9c4a', light: '#6cc46a' });
    return [...t.solid, ...t.canopy];
  }),
  mountains: () => [
    P('cone', [0, -10, -170], [180, 280], '#4e7a44'),
    P('cone', [0, 170, -170], [60, 90], '#8a8470', { line: false }),
    P('cone', [-160, -10, -140], [90, 140], '#3f7a3a'),
    P('cone', [160, -10, -140], [90, 130], '#4f8a44'),
  ],
  volcano: () => [
    P('cone', [0, -10, -170], [170, 300], '#7a7068'),
    P('cone', [0, 190, -170], [58, 90], '#a49a90', { line: false }),
    P('ball', [10, 300, -170], [30, 18, 30], '#e8e4e0', { line: false }),
  ],
};

/** The menu's map model: { solid, canopy } around the middle, in the theme's colours and props. */
export function dioramaParts(themeId, theme) {
  const look = STAGES[themeId] || STAGES.chocolate, solid = [], canopy = [];
  solid.push(P('cyl', [0, -24, 0], [250, 24], theme.edge), P('cyl', [0, -20, 0], [240, 20.5], theme.ground, { line: false }));
  solid.push(...(BACKDROPS[look.scenery]?.(theme) || []));
  const spots = [[-120, -40], [115, -60], [20, 70], [-60, 120], [140, 80]];
  theme.props.forEach((p, i) => {
    for (const [x, z] of i === 0 ? [spots[0], spots[4]] : [spots[i]]) {
      const r = (p.r[0] + p.r[1]) / 2, parts = propParts({ x, y: z, r, c: r * p.solid, shape: p.shape }, p);
      solid.push(...parts.solid);
      canopy.push(...parts.canopy);
    }
  });
  solid.push(...wallParts({ x: -170, y: 40, w: 90, h: 16 }, theme.wall));
  canopy.push(...coverParts({ x: -40, y: 150, r: 50, puffs: [0, 1, 2, 3, 4].map((j) => [Math.cos(j * 1.26) * 22, Math.sin(j * 1.26) * 22, 26]) }, theme.cover));
  return { solid, canopy };
}
