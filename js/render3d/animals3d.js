/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The 3D animals, written as plain data: lists of simple shapes (balls, cones, tubes, discs).
// kit3d.js turns a list into Three.js objects. Nothing here needs Three.js, so tests can check it.
//
// Units: 1 = the fighter's radius. +y is up, +z is the way the animal faces, +x is its left
// (screen right when it faces you, the same as the 2D drawing).
// The parts use the same names as the 2D drawing (sprites.js): an animal's `ear` and `face`
// pick its EARS and FACES entries in both views, so the two always match.
//
// A part: { bone, shape, at, size, color, dir?, normal?, spin?, line?, coat?, pivot?, sway? }
//   shape: ball (size = 3 radii), cone / cyl (radius, length), box (w, h, d), disc (2 radii),
//          arc (radius, thickness, sweep), horn (path of 3 points, size = base and tip radius)
//   dir: point the shape's length (its y) this way.   normal: face a disc or arc this way.
//   line: false for no ink outline (eyes, cheeks, whiskers).   coat: wear the animal's coat texture.
//   pivot + sway: the part swings around the pivot point (ears, manes, flaps).
import { mixHex, shadeHex, brightness } from '../shared/color.js';

export const HEAD_R = 0.74; // big round chibi head, about as wide as the body
export const BODY_R = [0.8, 0.62, 0.74];

// Bones: named joints the rig moves. Positions are relative to the parent bone.
// spin sits at the middle of the body, so a rolling animal turns around its centre.
export const SKELETON = {
  spin: { parent: 'root', at: [0, 0.9, 0] },
  body: { parent: 'spin', at: [0, -0.28, 0] },
  head: { parent: 'spin', at: [0, 0.52, 0.06] },
  tail: { parent: 'spin', at: [0, -0.42, -0.6] },
  wingL: { parent: 'spin', at: [-0.7, -0.05, -0.02] },
  wingR: { parent: 'spin', at: [0.7, -0.05, -0.02] },
  footL: { parent: 'spin', at: [-0.4, -0.84, 0.34] },
  footR: { parent: 'spin', at: [0.4, -0.84, 0.34] },
  arm: { parent: 'spin', at: [0, -0.2, 0] },
  hand: { parent: 'arm', at: [0, 0, 0.84] }, // the rig turns the arm to hold food to the side or swing it
};

export const P = (bone, shape, at, size, color, more = {}) => ({ bone, shape, at, size, color, ...more });
const SIDES = [-1, 1];
const side = (s) => (s < 0 ? 'L' : 'R');
export const norm = (v) => {
  const m = Math.hypot(...v) || 1;
  return v.map((x) => x / m);
};
export const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);

/**
 * A point on the front of the head for a spot on the flat 2D face (x right, y down, in fighter
 * radii, as sprites.js uses), pushed `out` along the surface. Returns the point and the surface normal.
 */
export function face(x, y, out = 0) {
  let px = x * HEAD_R * 0.95, py = -(y - 0.05) * HEAD_R * 0.95;
  const m = Math.hypot(px, py), lim = HEAD_R * 0.97;
  if (m > lim) [px, py] = [(px * lim) / m, (py * lim) / m];
  const pz = Math.sqrt(Math.max(0, HEAD_R * HEAD_R - px * px - py * py));
  const n = [px / HEAD_R, py / HEAD_R, pz / HEAD_R];
  return { at: add([px, py, pz], n, out), n };
}

/** A point on the body's surface in a direction (body bone coordinates). */
export const onBody = (dir, out = 0) => {
  const d = norm(dir), k = 1 / Math.hypot(d[0] / BODY_R[0], d[1] / BODY_R[1], d[2] / BODY_R[2]);
  return add(d.map((v) => v * k), d, out);
};

/** Evenly spread points over a sphere (a spiral), for fur tufts. */
export function spiralPoints(count) {
  const out = [], golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count, rad = Math.sqrt(1 - y * y), a = i * golden;
    out.push([Math.cos(a) * rad, y, Math.sin(a) * rad]);
  }
  return out;
}

/**
 * Overlapping plates laid like roof tiles over the back of a ball (pangolin scales), from the
 * top row (lat, radians up from the middle) down, wrapping `wrap` radians each side of the back.
 */
function tiles(bone, center, radii, { rows, from, to, wrap = Math.PI * 0.62, size, colors, line = true }) {
  const out = [];
  for (let row = 0; row < rows; row++) {
    const lat = from + ((to - from) * row) / Math.max(1, rows - 1), n = Math.max(3, Math.round(3 + row * 1.5));
    for (let i = 0; i < n; i++) {
      const phi = -wrap + (2 * wrap * (i + 0.25 + (row % 2) * 0.5)) / n;
      const dir = [Math.sin(phi) * Math.cos(lat), Math.sin(lat), -Math.cos(phi) * Math.cos(lat)];
      const at = add(center, dir.map((v, j) => v * radii[j] * 0.98));
      out.push(P(bone, 'ball', at, [size, size * 0.8, size * 0.3], colors[(row + i) % colors.length], { normal: dir, dir: [0, -1, 0], line, tile: true }));
    }
  }
  return out;
}

// ---- things on and behind the head (2D: EARS) ----
const smallEars = (a, y = 0.22) => SIDES.map((s) => P('head', 'ball', [s * 0.66, y, -0.06], [0.1, 0.22, 0.12], a.body, {
  dir: [s, 0.35, -0.1], pivot: [s * 0.55, y, -0.06], sway: 0.12, coat: true,
}));

export const EARS = {
  crescent: (a) => [ // carabao: big horns sweeping out and back
    ...smallEars(a),
    ...SIDES.map((s) => P('head', 'horn', null, [0.15, 0.045], '#d8cfbd', { path: [[s * 0.28, 0.5, -0.06], [s * 1.2, 0.55, -0.28], [s * 0.98, 1.02, -0.36]] })),
  ],
  vhorns: (a) => [ // tamaraw: short straight horns in a V
    ...smallEars(a, 0.27),
    ...SIDES.map((s) => P('head', 'horn', null, [0.1, 0.03], '#9a9196', { path: [[s * 0.18, 0.6, 0], [s * 0.32, 0.86, -0.05], [s * 0.44, 1.12, -0.14]] })),
  ],
  wide: (a) => SIDES.flatMap((s) => [ // tarsier: big, thin, round ears
    P('head', 'ball', [s * 0.64, 0.5, -0.1], [0.3, 0.38, 0.07], a.body, { normal: [s * 0.3, 0.1, 1], pivot: [s * 0.46, 0.32, -0.1], sway: 0.1 }),
    P('head', 'disc', [s * 0.64, 0.5, -0.02], [0.2, 0.27], '#e8b0a0', { normal: [s * 0.3, 0.1, 1], pivot: [s * 0.46, 0.32, -0.1], sway: 0.1, line: false }),
  ]),
  crest: (a) => Array.from({ length: 13 }, (_, i) => { // Philippine eagle: a shaggy crown of long feathers
    const t = Math.PI * (-0.02 + (i / 12) * 1.04), len = 0.55 + 0.12 * Math.sin(i * 2.3);
    const d = norm([Math.cos(t), Math.sin(t) + 0.25, -0.55]);
    return P('head', 'ball', add(d.map((v) => v * HEAD_R * 0.86), d, len * 0.5), [0.13, len * 0.55, 0.06], i % 3 === 1 ? a.accent : a.body, {
      dir: d, pivot: [0, 0.45, -0.25], sway: 0.07, // the whole crest sways as one
    });
  }),
  tufted: (a) => SIDES.flatMap((s) => [ // binturong: round ears with white tufts
    P('head', 'ball', [s * 0.5, 0.54, -0.06], [0.2, 0.2, 0.12], a.body, { coat: true }),
    P('head', 'cone', [s * 0.56, 0.66, -0.08], [0.07, 0.22], '#efe9df', { dir: [s * 0.4, 1, -0.2], pivot: [s * 0.56, 0.66, -0.08], sway: 0.15 }),
  ]),
  tall: (a) => SIDES.flatMap((s) => [ // mouse-deer: tall rounded ears
    P('head', 'ball', [s * 0.46, 0.74, -0.1], [0.14, 0.32, 0.06], a.body, { dir: [s * 0.55, 1, -0.15], pivot: [s * 0.34, 0.52, -0.1], sway: 0.12 }),
    P('head', 'ball', [s * 0.47, 0.75, -0.05], [0.08, 0.22, 0.03], '#e6c09a', { dir: [s * 0.55, 1, -0.15], pivot: [s * 0.34, 0.52, -0.1], sway: 0.12, line: false }),
  ]),
  cockcrest: (a) => Array.from({ length: 5 }, (_, i) => { // cockatoo: a pale crest curling up and back
    const len = 0.75 - Math.abs(i - 2) * 0.12, d = norm([(i - 2) * 0.28, 1, -0.65]), base = [(i - 2) * 0.1, 0.62, -0.06];
    return P('head', 'ball', add(base, d, len * 0.5), [0.09, len * 0.55, 0.05], i % 2 ? a.accent : '#fbf3c8', { dir: d, pivot: base, sway: 0.1 });
  }),
  mane: (a) => [ // warty pig: small pointed ears and a spiky mane along the top of the head
    ...SIDES.map((s) => P('head', 'cone', [s * 0.42, 0.5, -0.04], [0.14, 0.32], a.body, { dir: [s * 0.65, 0.8, -0.1], pivot: [s * 0.42, 0.5, -0.04], sway: 0.1 })),
    ...Array.from({ length: 7 }, (_, i) => {
      const t = Math.PI * (0.22 + (i / 6) * 0.62), d = [0, Math.sin(t), Math.cos(t)];
      return P('head', 'cone', d.map((v) => v * HEAD_R * 0.9), [0.11, i % 2 ? 0.2 : 0.3], a.accent, { dir: norm(add(d, [0, 0.2, -0.4])), pivot: [0, 0.5, -0.1], sway: 0.06 });
    }),
  ],
  membrane: (a) => SIDES.flatMap((s) => [ // flying lemur: gliding flaps at its sides and small round ears
    P('body', 'ball', [s * 0.72, 0.02, -0.04], [0.1, 0.5, 0.52], a.accent, { pivot: [s * 0.62, 0.3, -0.04], sway: 0.1, coat: true }),
    P('head', 'ball', [s * 0.42, 0.58, -0.08], [0.13, 0.13, 0.08], a.body),
  ]),
  croc: (a) => SIDES.map((s) => P('head', 'ball', [s * 0.3, 0.42, 0.42], [0.22, 0.2, 0.22], a.body, { coat: true })), // eye bumps
  batears: (a) => [ // flying fox: tall pointed ears, and folded wings at its sides
    ...SIDES.map((s) => P('head', 'cone', [s * 0.4, 0.54, -0.06], [0.15, 0.44], a.body, { dir: [s * 0.45, 1, -0.1], pivot: [s * 0.4, 0.54, -0.06], sway: 0.1 })),
    ...SIDES.map((s) => P('body', 'ball', [s * 0.74, 0, -0.06], [0.1, 0.56, 0.5], shadeHex(a.body, 0.8), { pivot: [s * 0.62, 0.32, -0.04], sway: 0.08 })),
  ],
  catears: (a) => SIDES.flatMap((s) => [ // leopard cat: pointed ears, pink inside
    P('head', 'cone', [s * 0.42, 0.54, -0.06], [0.17, 0.38], a.body, { dir: [s * 0.5, 1, -0.05], pivot: [s * 0.42, 0.54, -0.06], sway: 0.1, coat: true }),
    P('head', 'cone', [s * 0.43, 0.57, 0.03], [0.09, 0.25], '#e8b0a0', { dir: [s * 0.5, 1, -0.05], pivot: [s * 0.42, 0.54, -0.06], sway: 0.1, line: false }),
  ]),
  comb: (a) => [-0.2, 0, 0.2].map((z, i) => P('head', 'ball', [0, 0.74 + (i === 1 ? 0.08 : 0), z + 0.04], [0.08, 0.2 - Math.abs(z) * 0.3, 0.12], a.accent, { pivot: [0, 0.66, 0], sway: 0.05 })), // junglefowl: a red comb
  peacrest: (a) => [ // peacock-pheasant: a shining blue-green crest pointing forward
    P('head', 'ball', [0, 0.76, 0.08], [0.14, 0.15, 0.34], a.accent, { pivot: [0, 0.7, 0], sway: 0.06 }),
    P('head', 'cone', [0, 0.82, 0.32], [0.1, 0.24], a.accent, { dir: [0, 0.35, 1], pivot: [0, 0.7, 0], sway: 0.06 }),
  ],
  none: () => [],
};

// ---- muzzles, beaks and noses (2D: FACES) ----
const at = (x, y, out) => face(x, y, out).at;
const surface = (x, y, out = 0) => {
  const f = face(x, y, out);
  return { at: f.at, normal: f.n };
};
export const FACES = {
  muzzle: (a) => [
    P('head', 'ball', at(0, 0.36, -0.1), [0.42, 0.26, 0.28], a.belly),
    ...SIDES.map((s) => P('head', 'ball', at(s * 0.2, 0.34, 0.15), [0.05, 0.06, 0.03], '#2b272c', { line: false })),
  ],
  tarsier: () => [
    P('head', 'ball', at(0, 0.24, 0), [0.06, 0.045, 0.04], '#5a3a2a', { line: false }),
    P('head', 'arc', at(0, 0.34, 0.005), [0.07, 0.014, Math.PI * 0.7], '#5a3a2a', { normal: face(0, 0.34).n, spin: -Math.PI * 0.85, line: false }),
  ],
  hookbeak: (a) => [
    P('head', 'ball', at(0, 0.14, 0), [0.26, 0.19, 0.28], '#8b9cb4'),
    P('head', 'cone', at(0, 0.28, 0.16), [0.13, 0.34], '#8b9cb4', { dir: [0, -1, 0.45] }),
    ...SIDES.map((s) => P('head', 'disc', at(s * 0.5, -0.2, 0.004), [0.16, 0.06], a.accent, { ...surface(s * 0.5, -0.2, 0.004), spin: s * -0.3, line: false })),
  ],
  bearcat: () => [
    P('head', 'ball', at(0, 0.28, -0.08), [0.3, 0.22, 0.2], '#8a8480'),
    P('head', 'ball', at(0, 0.18, 0.06), [0.11, 0.07, 0.06], '#141212', { line: false }),
    ...SIDES.flatMap((s) => [-0.12, 0.08].map((k) => P('head', 'cyl', at(s * 0.2, 0.3, 0.02), [0.012, 0.55], '#f4f0ea', { dir: [s, k, 0.15], line: false }))),
  ],
  croc: (a) => [
    P('head', 'ball', [0, -0.16, 0.58], [0.5, 0.26, 0.62], a.body, { coat: true }),
    ...SIDES.flatMap((s) => [0.62, 0.86].map((z) => P('head', 'cone', [s * 0.32, -0.32, z], [0.04, 0.12], '#ffffff', { dir: [0, -1, 0.1], line: false }))),
    ...SIDES.map((s) => P('head', 'ball', [s * 0.12, 0, 1.05], [0.05, 0.05, 0.05], '#2f3a20', { line: false })),
  ],
  smallbeak: () => [
    ...SIDES.map((s) => P('head', 'disc', at(s * 0.34, -0.12, 0.003), [0.15, 0.13], '#a8c8e8', { ...surface(s * 0.34, -0.12, 0.003), line: false })),
    P('head', 'ball', at(0, 0.16, 0.02), [0.15, 0.17, 0.16], '#4a4a52'),
    P('head', 'cone', at(0, 0.28, 0.08), [0.08, 0.16], '#4a4a52', { dir: [0, -1, 0.5] }),
  ],
  pigsnout: (a) => [
    P('head', 'disc', at(0, 0.08, 0.004), [0.42, 0.06], '#e6dccb', { ...surface(0, 0.08, 0.004), line: false }),
    P('head', 'cyl', at(0, 0.36, -0.12), [0.24, 0.36], '#8a7a74', { dir: [0, -0.1, 1] }),
    P('head', 'disc', add(at(0, 0.36, -0.12), [0, -0.036, 0.36]), [0.22, 0.2], '#a8968e', { normal: [0, -0.1, 1], line: false }),
    ...SIDES.map((s) => P('head', 'ball', add(at(0, 0.36, -0.12), [s * 0.09, -0.036, 0.365]), [0.05, 0.06, 0.02], '#2b2224', { line: false })),
    ...SIDES.flatMap((s) => [[0.44, 0.05], [0.52, 0.3]].map(([x, y]) => P('head', 'ball', at(s * x, y, 0), [0.06, 0.06, 0.06], a.belly, { line: false }))),
    ...SIDES.map((s) => P('head', 'cone', at(s * 0.32, 0.42, 0.02), [0.05, 0.2], '#f4efe2', { dir: [s * 0.3, 1, 0.5] })),
  ],
  colugo: (a) => [
    ...SIDES.map((s) => P('head', 'disc', at(s * 0.34, -0.1, 0.004), [0.2, 0.2], a.accent, { ...surface(s * 0.34, -0.1, 0.004), line: false })),
    P('head', 'ball', at(0, 0.24, 0.02), [0.08, 0.06, 0.05], '#3a2e26', { line: false }),
  ],
  hornbill: (a) => [ // a huge curved red bill, pale at the base, with a casque on top
    P('head', 'horn', null, [0.22, 0.05], a.accent, { path: [[0, -0.04, 0.6], [0, -0.04, 1.28], [0, -0.62, 1.3]] }),
    P('head', 'ball', [0, -0.04, 0.68], [0.25, 0.13, 0.12], '#f2d27a', { line: false }),
    P('head', 'ball', [0, 0.24, 0.76], [0.14, 0.13, 0.38], a.accent),
  ],
  pangolin: (a) => [
    P('head', 'cone', at(0, 0.2, -0.12), [0.18, 0.38], a.belly, { dir: [0, -0.25, 1] }),
    P('head', 'ball', add(at(0, 0.2, -0.12), [0, -0.09, 0.37]), [0.07, 0.055, 0.05], '#5a3a28', { line: false }),
  ],
  foxbat: (a) => [ // a fox-like snout with a dark nose
    P('head', 'cone', at(0, 0.22, -0.12), [0.2, 0.36], a.belly, { dir: [0, -0.2, 1] }),
    P('head', 'ball', add(at(0, 0.22, -0.12), [0, -0.07, 0.35]), [0.08, 0.06, 0.05], '#1a1214', { line: false }),
  ],
  cat: (a) => [ // a pale muzzle, pink nose and whiskers
    ...SIDES.map((s) => P('head', 'ball', at(s * 0.13, 0.34, -0.06), [0.17, 0.13, 0.14], a.belly)),
    P('head', 'ball', at(0, 0.22, 0.06), [0.07, 0.05, 0.04], '#d88a8a', { line: false }),
    ...SIDES.flatMap((s) => [-0.12, 0.08].map((k) => P('head', 'cyl', at(s * 0.22, 0.34, 0.02), [0.012, 0.55], '#f4f0ea', { dir: [s, k, 0.15], line: false }))),
  ],
  turtle: (a) => [ // a narrow, hooked beak like a hawk's, and scales on the head
    P('head', 'ball', at(0, 0.2, 0), [0.22, 0.17, 0.22], '#d8c890'),
    P('head', 'cone', at(0, 0.32, 0.1), [0.09, 0.14], '#d8c890', { dir: [0, -1, 0.6] }),
    ...[[-0.42, 0.2], [0.42, 0.2], [-0.3, -0.42], [0.3, -0.42], [0, -0.55]].map(([x, y]) => P('head', 'disc', at(x, y, 0.004), [0.1, 0.07], shadeHex(a.body, 0.7), { ...surface(x, y, 0.004), line: false })),
  ],
  dove: () => [
    P('head', 'ball', at(0, 0.14, 0.02), [0.09, 0.08, 0.1], '#2a2a30'),
    P('head', 'cone', at(0, 0.2, 0.08), [0.05, 0.1], '#2a2a30', { dir: [0, -1, 0.5] }),
  ],
  rooster: (a) => [
    P('head', 'ball', at(0, 0.14, 0.02), [0.12, 0.11, 0.13], '#e8c048'),
    P('head', 'cone', at(0, 0.22, 0.1), [0.07, 0.14], '#e8c048', { dir: [0, -1, 0.5] }),
    ...SIDES.map((s) => P('head', 'ball', at(s * 0.07, 0.4, 0.02), [0.06, 0.12, 0.05], a.accent)),
  ],
  dugong: (a) => [
    P('head', 'ball', at(0, 0.36, -0.1), [0.42, 0.3, 0.3], a.belly),
    ...SIDES.flatMap((s) => [[0.12, 0.3], [0.24, 0.36], [0.16, 0.46]].map(([x, y]) => P('head', 'ball', at(s * x, y, 0.15), [0.025, 0.025, 0.02], a.accent, { line: false }))),
    ...SIDES.map((s) => P('head', 'ball', at(s * 0.12, 0.18, 0.12), [0.05, 0.03, 0.02], '#3a3a40', { line: false })),
  ],
  spotdeer: (a) => [
    P('head', 'ball', at(0, 0.3, -0.06), [0.26, 0.19, 0.2], a.belly),
    P('head', 'ball', at(0, 0.22, 0.1), [0.1, 0.07, 0.05], '#1e1612', { line: false }),
  ],
  pheasant: () => [ // a small dark beak and a white stripe over each eye
    P('head', 'ball', at(0, 0.16, 0.02), [0.12, 0.12, 0.13], '#5a5a62'),
    P('head', 'cone', at(0, 0.24, 0.08), [0.07, 0.14], '#5a5a62', { dir: [0, -1, 0.5] }),
    ...SIDES.map((s) => P('head', 'disc', at(s * 0.38, -0.3, 0.004), [0.2, 0.045], '#f4f0e8', { ...surface(s * 0.38, -0.3, 0.004), spin: s * 0.25, line: false })),
  ],
  deer: (a) => [
    P('head', 'ball', at(0, 0.26, -0.06), [0.24, 0.18, 0.2], a.belly),
    P('head', 'ball', at(0, 0.2, 0.1), [0.1, 0.07, 0.05], '#1e1612', { line: false }),
  ],
};

// ---- markings on the body (2D: BODY_MARKS) ----
export const MARKS = {
  croc: (a) => [
    ...[[-0.7, 0.05], [0.7, 0.05], [-0.6, -0.3], [0.6, -0.3]].map(([x, y]) => P('body', 'disc', onBody([x, y, 0.35], 0.004), [0.1, 0.07], a.accent, { normal: norm([x, y, 0.35]), line: false })),
    ...[0.15, -0.2, -0.5].flatMap((z) => SIDES.map((s) => P('body', 'cone', onBody([s * 0.18, 1, z], -0.02), [0.07, 0.14], a.accent, { dir: norm([s * 0.2, 1, z]) }))),
  ],
  pangolin: (a) => [
    ...tiles('body', [0, 0, 0], BODY_R, { rows: 4, from: 1.2, to: -0.1, size: 0.24, colors: [a.body, shadeHex(a.body, 0.88)] }),
    ...tiles('head', [0, 0, 0], [HEAD_R, HEAD_R, HEAD_R], { rows: 3, from: 1.35, to: 0.55, wrap: Math.PI * 0.9, size: 0.17, colors: [a.body, shadeHex(a.body, 0.88)] }), // over the forehead, as in 2D
  ],
  smallbeak: () => [P('body', 'ball', [0, -0.48, -0.5], [0.3, 0.14, 0.22], '#e8382a')],
  hornbill: () => [P('body', 'ball', [0, -0.3, 0], [0.83, 0.42, 0.77], '#2a2224')],
  foxbat: (a) => [ // the golden crown and nape
    P('head', 'ball', [0, 0.36, -0.08], [0.66, 0.42, 0.62], a.accent, { line: false, coat: true }),
    P('body', 'ball', onBody(norm([0, 1, -0.4]), -0.1), [0.5, 0.22, 0.45], a.accent, { line: false, coat: true }),
  ],
  cat: (a) => [ // dark spots over the coat and stripes over the forehead
    ...[[-0.75, 0.1, 0.3], [0.75, 0.1, 0.3], [-0.6, -0.35, 0.4], [0.6, -0.35, 0.4], [-0.5, 0.4, -0.5], [0.5, 0.4, -0.5], [0, 0.7, -0.6], [-0.8, -0.1, -0.4], [0.8, -0.1, -0.4]]
      .map(([x, y, z]) => P('body', 'disc', onBody([x, y, z], 0.004), [0.09, 0.07], a.accent, { normal: norm([x, y, z]), line: false })),
    ...[-0.14, 0.14].map((x) => P('head', 'disc', at(x, -0.55, 0.004), [0.03, 0.15], a.accent, { ...surface(x, -0.55, 0.004), line: false })),
  ],
  turtle: (a) => [ // a domed shell of amber-and-brown plates over the back
    P('body', 'ball', [0, 0.08, -0.2], [1, 0.7, 0.84], '#6a4626'),
    ...SIDES.map((s) => P('body', 'ball', [s * 0.78, -0.34, 0.36], [0.16, 0.38, 0.07], a.body, { dir: norm([s * 0.7, -0.25, 0.6]), coat: true })), // front flippers
    ...tiles('body', [0, 0.08, -0.2], [1, 0.7, 0.84], { rows: 3, from: 1.2, to: 0.2, size: 0.3, colors: [a.accent, '#8a5a2e'] }),
  ],
  dove: (a) => [ // the white chest with its red "bleeding heart" patch
    P('body', 'disc', onBody([0, 0.1, 1], 0.006), [0.5, 0.42], a.belly, { normal: norm([0, 0.1, 1]), line: false }),
    P('body', 'disc', onBody([0, 0.1, 1], 0.012), [0.13, 0.17], a.accent, { normal: norm([0, 0.1, 1]), line: false }),
  ],
  rooster: (a) => [ // golden neck feathers over the dark green chest
    P('body', 'ball', onBody([0, -0.3, 1], -0.22), [0.6, 0.4, 0.32], a.belly, { line: false }),
    ...[-0.6, -0.3, 0, 0.3, 0.6].map((x) => P('body', 'cone', onBody([x, 0.75, 0.55], -0.02), [0.1, 0.32], '#f0a830', { dir: norm([x * 0.4, -1, 0.35]) })),
  ],
  spotdeer: (a) => [[-0.7, 0.1, 0.2], [0.7, 0.1, 0.2], [-0.75, -0.25, -0.1], [0.75, -0.25, -0.1], [-0.5, 0.4, -0.5], [0.5, 0.4, -0.5], [-0.3, 0.6, -0.6], [0.3, 0.6, -0.6], [-0.85, 0.2, -0.3], [0.85, 0.2, -0.3]]
    .map(([x, y, z]) => P('body', 'disc', onBody([x, y, z], 0.004), [0.06, 0.06], a.accent, { normal: norm([x, y, z]), line: false })),
  pheasant: (a) => [-2, -1, 0, 1, 2].flatMap((i) => { // shining eyespots on the fanned tail
    const d = norm([i * 0.3, 0.1, -1]), spot = add(d.map((v) => v * 0.52), [0, 0.05, 0]);
    return [
      P('tail', 'disc', spot, [0.09, 0.09], '#c8b898', { normal: [0, 1, 0], line: false }),
      P('tail', 'disc', add(spot, [0, 0.006, 0]), [0.05, 0.05], a.accent, { normal: [0, 1, 0], line: false }),
    ];
  }),
  deer: () => [0.22, 0.02].map((y) => P('body', 'arc', onBody([0, y, 1], 0.004), [0.3, 0.035, Math.PI * 0.6], '#fffaf0', { normal: norm([0, y, 1]), spin: -Math.PI * 0.8, line: false })),
};

// ---- how each animal is built below the head: feet, tail, wings, coat ----
// coat: fur, feather, scale or skin.  shag: how fluffy (0 = smooth).
export const BUILDS = {
  carabao: { feet: 'hoof', tail: 'tuft', coat: 'skin', shag: 0 },
  tamaraw: { feet: 'hoof', tail: 'tuft', coat: 'fur', shag: 0.35 },
  tarsier: { feet: 'paw', tail: 'thin', coat: 'fur', shag: 0.6 },
  eagle: { feet: 'bird', tail: 'fan', wings: true, coat: 'feather', shag: 0, feetColor: '#f0c23a' },
  binturong: { feet: 'paw', tail: 'bushy', coat: 'fur', shag: 1 },
  crocodile: { feet: 'claw', tail: 'croc', coat: 'scale', shag: 0 },
  pangolin: { feet: 'claw', tail: 'scaly', coat: 'scale', shag: 0 },
  mousedeer: { feet: 'hoof', tail: 'stub', coat: 'fur', shag: 0.25 },
  cockatoo: { feet: 'bird', tail: 'fan', wings: true, coat: 'feather', shag: 0, feetColor: '#6a6a72' },
  wartypig: { feet: 'hoof', tail: 'curl', coat: 'fur', shag: 0.5 },
  colugo: { feet: 'paw', tail: 'flap', coat: 'fur', shag: 0.45 },
  hornbill: { feet: 'bird', tail: 'fan', wings: true, coat: 'feather', shag: 0, feetColor: '#4a4448' },
  flyingfox: { feet: 'claw', tail: 'stub', coat: 'fur', shag: 0.5 },
  leopardcat: { feet: 'paw', tail: 'thin', coat: 'fur', shag: 0.3 },
  hawksbill: { feet: 'paw', tail: 'stub', coat: 'scale', shag: 0 },
  pheasant: { feet: 'bird', tail: 'fan', wings: true, coat: 'feather', shag: 0, feetColor: '#5a5a62' },
  dove: { feet: 'bird', tail: 'fan', wings: true, coat: 'feather', shag: 0, feetColor: '#c86a7a' },
  junglefowl: { feet: 'bird', tail: 'fan', wings: true, coat: 'feather', shag: 0, feetColor: '#8a8a7a' },
  dugong: { feet: 'paw', tail: 'flap', coat: 'skin', shag: 0 },
  spotdeer: { feet: 'hoof', tail: 'stub', coat: 'fur', shag: 0.25 },
};

export const FEET = {
  hoof: (a) => [P('foot', 'cyl', [0, -0.08, 0], [0.15, 0.2], a.body, { coat: true }), P('foot', 'cyl', [0, -0.12, 0], [0.155, 0.07], '#3a2a22')],
  paw: (a) => [P('foot', 'ball', [0, -0.02, 0.04], [0.17, 0.12, 0.2], a.body, { coat: true })],
  claw: (a) => [
    P('foot', 'ball', [0, -0.02, 0.04], [0.18, 0.12, 0.22], a.body, { coat: true }),
    ...[-0.08, 0, 0.08].map((x) => P('foot', 'cone', [x, -0.06, 0.2], [0.03, 0.1], '#f4efe2', { dir: [0, -0.2, 1], line: false })),
  ],
  bird: (a, b) => [
    P('foot', 'cyl', [0, -0.08, 0], [0.05, 0.2], b.feetColor),
    ...[-0.5, 0, 0.5].map((k) => P('foot', 'cyl', [0, -0.1, 0], [0.035, 0.22], b.feetColor, { dir: [k, 0, 1] })),
  ],
};

export const TAILS = {
  tuft: (a) => [
    P('tail', 'cyl', [0, 0, 0], [0.05, 0.5], a.body, { dir: [0, -0.7, -1] }),
    P('tail', 'ball', [0, -0.29, -0.41], [0.09, 0.12, 0.09], shadeHex(a.body, 0.6)),
  ],
  bushy: (a) => [[0, 0.02, 0.28], [-0.26, 0.04, 0.26], [-0.5, 0.14, 0.22], [-0.68, 0.34, 0.18], [-0.7, 0.56, 0.14]].map(([z, y, r]) =>
    P('tail', 'ball', [0, y, z], [r, r, r], a.body, { coat: true })),
  croc: (a) => [
    P('tail', 'cone', [0, 0, 0.1], [0.32, 1.15], a.body, { dir: [0, -0.18, -1], coat: true }),
    ...[-0.35, -0.65].map((z) => P('tail', 'cone', [0, 0.18 + z * 0.12, z], [0.06, 0.12], a.accent, { dir: [0, 1, 0] })),
  ],
  scaly: (a) => [
    P('tail', 'cone', [0, 0, 0.1], [0.36, 1], a.body, { dir: [0, -0.3, -1], coat: true }),
    ...[-0.2, -0.45, -0.7].map((z, i) => P('tail', 'ball', [0, 0.16 + z * 0.28, z], [0.3 - i * 0.07, 0.08, 0.2], shadeHex(a.body, 0.88), { dir: [0, 1, 0.5] })),
  ],
  fan: (a) => [-2, -1, 0, 1, 2].map((i) => { // tail feathers spread like a fan, lying flat
    const d = norm([i * 0.3, 0.1, -1]);
    return P('tail', 'ball', d.map((v) => v * 0.36), [0.12, 0.38, 0.06], i % 2 ? a.accent : a.body, { dir: d, normal: [0, 1, 0] });
  }),
  thin: (a) => [
    P('tail', 'cyl', [0, 0, 0], [0.04, 1.2], a.body, { dir: [0, -0.35, -1] }),
    P('tail', 'ball', [0, -0.4, -1.14], [0.08, 0.08, 0.16], shadeHex(a.body, 0.8)),
  ],
  curl: (a) => [P('tail', 'arc', [0, 0.04, -0.1], [0.1, 0.035, Math.PI * 1.5], a.body, { normal: [1, 0, 0] })],
  stub: (a) => [P('tail', 'ball', [0, 0.06, -0.06], [0.1, 0.12, 0.1], a.body, { coat: true })],
  flap: (a) => [P('tail', 'ball', [0, -0.18, -0.12], [0.42, 0.34, 0.06], a.accent, { normal: [0, 0.4, -1] })],
};

const wing = (a, s) => [
  P(`wing${side(s)}`, 'ball', [s * 0.04, -0.12, -0.04], [0.12, 0.42, 0.32], a.body, { coat: true }),
  ...[-0.12, 0, 0.12].map((z, i) => P(`wing${side(s)}`, 'ball', [s * 0.06, -0.5 + Math.abs(z), z - 0.04], [0.07, 0.2, 0.1], i === 1 ? a.accent : shadeHex(a.body, 0.85))),
];

/** Fur tufts spread evenly over the back and head, combed back; never on the face or pale chest. */
function fur(a, shag) {
  if (shag <= 0) return [];
  const color = shadeHex(a.body, 0.94), len = 0.08 + 0.1 * shag, out = [];
  for (const n of spiralPoints(Math.round(56 * shag))) {
    if (n[1] < -0.55 || (n[2] > 0.3 && n[1] < 0.55)) continue; // underside and chest stay smooth
    out.push(P('body', 'cone', onBody(n, -0.03), [0.09, len], color, { dir: norm(add(n, [0, -0.1, -0.9])), line: false, tuft: true }));
  }
  for (const n of spiralPoints(Math.round(26 * shag))) {
    if (n[2] > -0.1 || n[1] < -0.2) continue; // only the back and top of the head, never the face
    out.push(P('head', 'cone', n.map((v) => v * HEAD_R * 0.96), [0.08, len * 0.8], color, { dir: norm(add(n, [0, -0.1, -0.9])), line: false, tuft: true }));
  }
  return out;
}

// Eyes: where they sit on the flat 2D face and how big (same numbers as sprites.js).
export const EYES = {
  colugo: { y: -0.1, x: 0.34, size: 1.45, iris: '#5a3a24' },
  hornbill: { y: -0.28, x: 0.36, size: 1 },
  smallbeak: { y: -0.12, x: 0.34, size: 1 },
  croc: { y: -0.64, x: 0.42, size: 1, out: 0.12 },
  tarsier: { y: -0.12, x: 0.36, size: 2.1 },
  hookbeak: { y: -0.16, x: 0.32, size: 1 },
};
const DEFAULT_EYE = { y: -0.12, x: 0.34, size: 1 };

/** Bead eyes set into the head, with a sparkle; the tarsier's are huge and amber. Each eye is its own bone so it can blink. */
export function eyes(a) {
  const e = EYES[a.face] || DEFAULT_EYE, k = e.size, dark = brightness(a.body) < 90, bones = {}, parts = [];
  for (const s of SIDES) {
    const name = `eye${side(s)}`, f = face(s * e.x, e.y, (e.out || 0) - (k > 1 ? 0.05 : 0.02));
    bones[name] = { parent: 'head', at: f.at, normal: f.n };
    const n = f.n, up = [0, 1, 0];
    if (k > 1) {
      parts.push(P(name, 'ball', [0, 0, 0], [0.09 * k, 0.09 * k, 0.09 * k], '#f2f0e8', { eye: true }));
      parts.push(P(name, 'disc', n.map((v) => v * 0.09 * k * 1.01), [0.065 * k, 0.065 * k], e.iris || '#c98a2a', { normal: n, line: false }));
      parts.push(P(name, 'ball', n.map((v) => v * 0.09 * k), [0.03 * k, 0.03 * k, 0.012 * k], '#1a1416', { normal: n, line: false }));
    } else {
      if (dark) parts.push(P(name, 'disc', n.map((v) => v * 0.03), [0.155, 0.155], '#f4efe6', { normal: n, line: false }));
      parts.push(P(name, 'ball', [0, 0, 0], [0.122, 0.122, 0.1], '#1a1416', { line: false, eye: true })); // big glossy bead eyes
      parts.push(P(name, 'disc', add(n.map((v) => v * 0.101), up, -0.035), [0.066, 0.055], '#3a2a2a', { normal: n, line: false }));
    }
    const r = k > 1 ? 0.09 * k : 0.122;
    parts.push(P(name, 'ball', add(n.map((v) => v * r * 0.9), add(up, [s * -0.4, 0, 0]), r * 0.38), [r * 0.38, r * 0.38, r * 0.2], '#ffffff', { normal: n, line: false, sparkle: true }));
    parts.push(P(name, 'ball', add(n.map((v) => v * r * 0.92), add(up, [s * -0.5, 0, 0]), -r * 0.42), [r * 0.15, r * 0.15, r * 0.1], '#ffffff', { normal: n, line: false, sparkle: true }));
  }
  return { bones, parts };
}

export const cheeks = (a) => SIDES.map((s) => {
  const f = face(s * 0.55, 0.22, 0.004);
  return P('head', 'disc', f.at, [0.13, 0.08], mixHex(a.body, '#ff6e82', 0.45), { normal: f.n, line: false, cheek: true });
});

/** The full shape list for an animal: { bones, parts }. */
export function animalSpec(a) {
  const b = BUILDS[a.id] || BUILDS.carabao;
  const e = eyes(a);
  const bones = { ...SKELETON, ...e.bones };
  const parts = [
    P('body', 'ball', [0, 0, 0], BODY_R, a.body, { coat: true, main: true }),
    P('body', 'ball', [0, -0.1, 0.36], [0.56, 0.5, 0.4], a.belly, { line: false }),
    P('head', 'ball', [0, 0, 0], [HEAD_R, HEAD_R, HEAD_R], a.body, { coat: true, main: true }),
    ...(MARKS[a.face]?.(a) || []),
    ...(EARS[a.ear] || EARS.none)(a),
    ...(FACES[a.face]?.(a) || []),
    ...e.parts,
    ...cheeks(a),
    ...(TAILS[b.tail]?.(a) || []),
    ...SIDES.flatMap((s) => FEET[b.feet](a, b).map((p) => ({ ...p, bone: `foot${side(s)}` }))),
    ...(b.wings ? SIDES.flatMap((s) => wing(a, s)) : []),
    P('arm', 'cyl', [0, 0, 0], [0.1, 0.84], b.wings ? shadeHex(a.body, 0.85) : a.body, { dir: [0, 0, 1], line: false }), // a short arm out of the body
    P('hand', 'ball', [0, 0, 0], [0.16, 0.14, 0.16], shadeHex(a.body, b.wings ? 0.85 : 0.92), { line: false }),
    ...fur(a, b.shag),
  ];
  return { bones, parts, build: b };
}
