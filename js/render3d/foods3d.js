/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Every food as a little 3D model, written as plain shape lists like the animals (animals3d.js).
// Units: 1 = the food's size; it sits around the middle. Long foods (baguette, hotdog, hammer,
// fish sticks, noodles) point along +z, so the renderer can turn them to face where they're swung
// or flying. Nothing here needs Three.js, so tests can check it.
import { shadeHex } from '../shared/color.js';

const P = (shape, at, size, color, more = {}) => ({ shape, at, size, color, ...more });
const ring = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2, i));

/** A cup with a lid and a straw (drinks). */
const cup = (color, lid, straw = '#ffffff') => [
  P('cyl', [0, -0.75, 0], [0.5, 1.3], color),
  P('cyl', [0, -0.75, 0], [0.42, 0.12], shadeHex(color, 0.8), { line: false }),
  P('ball', [0, 0.56, 0], [0.54, 0.22, 0.54], lid),
  P('cyl', [0.12, 0.5, 0], [0.07, 0.75], straw, { dir: [0.25, 1, 0] }),
];

export const FOOD_MODELS = {
  roll: () => [ // a golden dinner roll with scored lines on top
    P('ball', [0, 0, 0], [1, 0.68, 0.85], '#d9a35a'),
    P('ball', [0, 0.28, 0], [0.78, 0.38, 0.62], '#e8bc78', { line: false }),
    ...[-0.3, 0, 0.3].map((x) => P('box', [x, 0.6, 0], [0.06, 0.04, 0.5], '#b07a3a', { line: false })),
  ],
  tomato: () => [
    P('ball', [0, 0, 0], [1, 0.88, 1], '#e8394a'),
    P('ball', [-0.3, 0.35, 0.3], [0.25, 0.2, 0.2], '#ff8a8a', { line: false }), // the shine
    ...ring(5, (a) => P('cone', [0, 0.84, 0], [0.12, 0.42], '#3f9c4a', { dir: [Math.cos(a), 0.25, Math.sin(a)], line: false })),
    P('cyl', [0, 0.8, 0], [0.06, 0.25], '#2f7a34'),
  ],
  croissant: () => [ // a flaky crescent
    P('horn', null, [0.42, 0.16], '#e8a64a', { path: [[0, 0, 0], [0.9, 0, -0.3], [1.2, 0, -0.9]] }),
    P('horn', null, [0.42, 0.16], '#e8a64a', { path: [[0, 0, 0], [-0.9, 0, -0.3], [-1.2, 0, -0.9]] }),
    P('ball', [0, 0.05, 0], [0.55, 0.45, 0.5], '#f0b85a'),
    ...[-0.25, 0.25].map((x) => P('box', [x, 0.3, 0], [0.05, 0.2, 0.5], '#b07a3a', { line: false })),
  ],
  boba: () => [ // the blaster: a milk tea cup full of dark pearls
    ...cup('#e8d0b0', '#f4f0e8', '#ff7aa0'),
    ...[[-0.2, -0.5], [0.2, -0.45], [0, -0.3]].map(([x, y]) => P('ball', [x, y, 0.42], [0.13, 0.13, 0.08], '#3b2a22', { line: false })),
  ],
  pearl: () => [P('ball', [0, 0, 0], [1, 1, 1], '#3b2a22'), P('ball', [-0.3, 0.35, 0.5], [0.3, 0.3, 0.2], '#7a5a4a', { line: false })],
  pizza: () => [ // a pizza throwing star: four cheesy points around a pepperoni middle
    ...ring(4, (a) => P('cone', [0, 0, 0], [0.42, 1.1], '#f2c94c', { dir: [Math.cos(a), 0, Math.sin(a)] })),
    P('cyl', [0, -0.12, 0], [0.5, 0.24], '#d9a35a'),
    P('cyl', [0, 0.1, 0], [0.3, 0.06], '#d8322a', { line: false }),
    ...ring(4, (a) => P('cyl', [Math.cos(a + 0.8) * 0.6, 0.08, Math.sin(a + 0.8) * 0.6], [0.12, 0.05], '#c8302a', { line: false })),
  ],
  icecream: () => [
    P('cone', [0, 0.1, 0], [0.48, 1.25], '#d9a35a', { dir: [0, -1, 0] }),
    ...[-0.6, -0.3].map((y) => P('cyl', [0, y, 0], [0.4 + y * 0.35, 0.04], '#b07a3a', { line: false })),
    P('ball', [0, 0.42, 0], [0.62, 0.55, 0.62], '#ffb8d0'),
    P('ball', [0, 0.18, 0], [0.66, 0.16, 0.66], '#ffd0e0', { line: false }),
    P('ball', [0, 1.0, 0], [0.15, 0.15, 0.15], '#d8222a'),
  ],
  chili: () => [ // a curved red chili with a green cap
    P('horn', null, [0.38, 0.06], '#e83a2a', { path: [[0, 0.5, 0], [0.1, -0.2, 0.2], [-0.2, -0.9, 0.5]] }),
    P('ball', [0, 0.55, 0], [0.3, 0.16, 0.3], '#3f9c4a'),
    P('cyl', [0, 0.6, 0], [0.06, 0.3], '#2f7a34'),
  ],
  seeds: () => [ // the sniper: a watermelon wedge
    P('ball', [0, 0, 0], [1, 0.62, 0.24], '#ff5a6a'),
    P('ball', [0, -0.14, 0], [1.06, 0.62, 0.22], '#3f9c4a'),
    P('ball', [0, -0.08, 0], [1.02, 0.6, 0.25], '#f4f0d8', { line: false }),
    ...[[-0.4, 0.15], [0, 0.3], [0.4, 0.15]].map(([x, y]) => P('ball', [x, y, 0.22], [0.07, 0.1, 0.05], '#1a1416', { line: false })),
  ],
  seed: () => [P('ball', [0, 0, 0], [0.7, 1, 0.7], '#1a1416'), P('ball', [-0.2, 0.3, 0.4], [0.2, 0.3, 0.2], '#5a4a4a', { line: false })],
  hotdog: () => [ // a sausage in a bun, with a mustard zigzag
    P('ball', [0, -0.1, 0], [0.5, 0.36, 1.1], '#e2b26a'),
    P('cyl', [0, 0.12, -1.25], [0.25, 2.5], '#c8503a', { dir: [0, 0, 1] }),
    ...[-0.7, -0.35, 0, 0.35, 0.7].map((z, i) => P('box', [(i % 2 ? 0.08 : -0.08), 0.38, z], [0.22, 0.05, 0.08], '#f2c430', { line: false })),
  ],
  pbj: () => [ // a peanut butter and jelly sandwich
    P('box', [0, -0.2, 0], [1.5, 0.28, 1.5], '#f0d8a0'),
    P('box', [0, 0.02, 0], [1.42, 0.14, 1.42], '#8a3a6a', { line: false }),
    P('box', [0, 0.14, 0], [1.44, 0.08, 1.44], '#c88a3a', { line: false }),
    P('box', [0, 0.32, 0], [1.5, 0.28, 1.5], '#f0d8a0'),
    P('box', [0, 0.47, 0], [1.3, 0.03, 1.3], '#e8c888', { line: false }),
  ],
  kernel: () => [ // a puff of popcorn
    P('ball', [0, 0, 0], [0.7, 0.62, 0.7], '#fff4d8'),
    P('ball', [0.45, 0.2, 0.1], [0.5, 0.45, 0.5], '#fffaf0'),
    P('ball', [-0.4, 0.25, -0.1], [0.45, 0.4, 0.45], '#f8e8b0'),
  ],
  popcorn: () => [ // a striped bucket heaped with popcorn
    P('cone', [0, 0.45, 0], [0.75, 1.4], '#ffffff', { dir: [0, -1, 0] }),
    ...ring(5, (a) => P('box', [Math.cos(a) * 0.6, -0.15, Math.sin(a) * 0.6], [0.2, 1.1, 0.04], '#d8322a', { normal: [Math.cos(a), 0, Math.sin(a)], dir: [0, 1, 0], line: false })),
    ...[[0, 0.6, 0], [0.35, 0.55, 0.2], [-0.3, 0.6, -0.2], [0.1, 0.85, -0.1], [-0.2, 0.55, 0.35]].map((at) => P('ball', at, [0.3, 0.27, 0.3], '#fff4d8')),
  ],
  soda: () => [ // a red can
    P('cyl', [0, -0.75, 0], [0.5, 1.5], '#d8322a'),
    P('cyl', [0, -0.15, 0], [0.505, 0.3], '#ffffff', { line: false }),
    P('cyl', [0, 0.72, 0], [0.42, 0.06], '#c8d0d8'),
    P('box', [0.12, 0.8, 0], [0.18, 0.03, 0.1], '#a8b0b8', { line: false }),
  ],
  smoothie: () => cup('#c84a8a', '#f4f0f4', '#ffffff'),
  shake: () => [...cup('#f0e0c8', '#ffffff', '#8a4a2a'), P('ball', [0, 0.85, 0], [0.35, 0.3, 0.35], '#ffffff'), P('ball', [0, 1.15, 0], [0.12, 0.12, 0.12], '#d8222a')],
  jello: () => [ // a wobbly green jello on a plate
    P('cyl', [0, -0.6, 0], [0.85, 0.08], '#f4f0e8'),
    P('cyl', [0, -0.55, 0], [0.62, 0.9], '#5ac85a'),
    P('ball', [0, 0.35, 0], [0.62, 0.22, 0.62], '#7ae07a'),
    P('ball', [-0.25, 0.1, 0.45], [0.15, 0.3, 0.1], '#c8ffc8', { line: false }),
  ],
  fortune: () => [ // a folded fortune cookie with its paper peeking out
    P('ball', [-0.35, 0, 0], [0.62, 0.5, 0.55], '#e8b860', { dir: [0.4, 1, 0] }),
    P('ball', [0.35, 0, 0], [0.62, 0.5, 0.55], '#e8b860', { dir: [-0.4, 1, 0] }),
    P('box', [0, 0.05, 0.5], [0.5, 0.18, 0.04], '#ffffff', { line: false }),
  ],
  banana: () => [ // a bunch of two bananas
    P('horn', null, [0.24, 0.08], '#f4d23a', { path: [[-0.2, -0.6, 0], [0.45, -0.1, 0], [0.3, 0.8, 0]] }),
    P('horn', null, [0.24, 0.08], '#f0c830', { path: [[-0.2, -0.6, 0.1], [-0.6, 0.0, 0.2], [-0.35, 0.8, 0.25]] }),
    P('ball', [-0.2, -0.65, 0.05], [0.12, 0.12, 0.12], '#5a3a1a'),
  ],
  peel: () => [ // a banana peel lying on the ground, ready to slip on
    P('ball', [0, 0.1, 0], [0.3, 0.3, 0.3], '#f4d23a'),
    ...ring(3, (a) => P('ball', [Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55], [0.5, 0.1, 0.2], '#f0c830', { dir: [Math.cos(a), 0, Math.sin(a)], normal: [0, 1, 0] })),
    P('cyl', [0, 0.3, 0], [0.06, 0.25], '#5a3a1a'),
  ],
  honey: () => [ // a clay honey pot with honey dripping over the rim
    P('ball', [0, -0.15, 0], [0.8, 0.75, 0.8], '#c8843a'),
    P('cyl', [0, 0.45, 0], [0.52, 0.2], '#a86a2a'),
    P('ball', [0, 0.65, 0], [0.45, 0.14, 0.45], '#f2b81a'),
    ...[-0.35, 0.3].map((x) => P('ball', [x, 0.4, 0.4], [0.1, 0.2, 0.08], '#f2b81a', { line: false })),
    P('cyl', [0.15, 0.6, 0], [0.05, 0.6], '#8a5a2a', { dir: [0.4, 1, 0] }),
  ],
  baguette: () => [ // a long loaf with diagonal slashes
    P('ball', [0, 0, 0.1], [0.32, 0.28, 1.5], '#d9a35a'),
    ...[-0.7, -0.15, 0.4, 0.95].map((z) => P('box', [0, 0.26, z], [0.18, 0.04, 0.28], '#f0cf90', { dir: [0, 1, 0], normal: [0.6, 0, 0.8], line: false })),
  ],
  candycane: () => [ // a red-and-white striped hammer
    ...[-0.9, -0.6, -0.3, 0, 0.3].map((z, i) => P('cyl', [0, 0, z], [0.13, 0.3], i % 2 ? '#d8222a' : '#ffffff', { dir: [0, 0, 1] })),
    P('cyl', [-0.5, 0, 0.75], [0.32, 1], '#ffffff', { dir: [1, 0, 0] }),
    ...[-0.35, 0, 0.35].map((x) => P('cyl', [x - 0.06, 0, 0.75], [0.33, 0.12], '#d8222a', { dir: [1, 0, 0], line: false })),
  ],
  spaghetti: () => [ // a long wavy noodle with a meatball on the end
    ...Array.from({ length: 9 }, (_, i) => P('ball', [Math.sin(i * 1.1) * 0.18, 0, -0.9 + i * 0.24], [0.1, 0.1, 0.16], '#f2cf6a', { line: i % 2 === 0 })),
    P('ball', [0, 0, 1.25], [0.3, 0.28, 0.3], '#8a3a2a'),
    P('ball', [0.05, 0.12, 1.25], [0.2, 0.08, 0.2], '#d8322a', { line: false }),
  ],
  fishsticks: () => [-0.28, 0.28].flatMap((x) => [ // two crispy fish stick daggers
    P('box', [x, 0, 0.2], [0.3, 0.24, 1.4], '#e8a64a'),
    P('box', [x, 0.13, 0.2], [0.22, 0.02, 1.3], '#f4c87a', { line: false }),
    P('box', [x, 0, -0.62], [0.36, 0.3, 0.22], '#a86a2a'),
  ]),
  box: () => [ // a lunchbox: a red box with a yellow band, a handle and a big question mark
    P('box', [0, 0, 0], [1.6, 1.05, 1], '#e2342a'),
    P('box', [0, 0.18, 0], [1.62, 0.18, 1.02], '#ffd23a', { line: false }),
    P('arc', [0, 0.52, 0], [0.4, 0.08, Math.PI], '#5a2a1a', { normal: [0, 0, 1] }),
    P('box', [0, -0.12, 0.51], [0.28, 0.42, 0.02], '#ffffff', { line: false }),
  ],
};

/**
 * Armor pieces as 3D models (melon helmet, waffle vest, bread loafers). Higher levels get a
 * silver (level 2) or gold (level 3) band, the same trim colours the icons use.
 */
const TRIM = [null, '#c9d3dc', '#ffd23a'];
export const ARMOR_MODELS = {
  head: (level = 1) => [ // half a watermelon worn as a helmet: green stripes outside, red inside the rim
    P('ball', [0, 0, 0], [0.9, 0.62, 0.9], '#3a8a2a'),
    ...ring(6, (a) => P('ball', [Math.cos(a) * 0.62, 0.12, Math.sin(a) * 0.62], [0.12, 0.42, 0.12], '#2a5a1a', { line: false })),
    P('cyl', [0, -0.12, 0], [0.88, 0.1], '#f4f0d0', { line: false }),
    P('cyl', [0, -0.2, 0], [0.8, 0.08], '#e84a5a'),
    ...ring(5, (a) => P('ball', [Math.cos(a) * 0.5, -0.24, Math.sin(a) * 0.5], [0.06, 0.04, 0.09], '#1a1416', { line: false })),
    ...(TRIM[level - 1] ? [P('cyl', [0, 0.02, 0], [0.92, 0.12], TRIM[level - 1], { line: false })] : []),
  ],
  body: (level = 1) => [ // a waffle vest: a golden waffle square with a grid of pockets and two straps
    P('box', [0, 0, 0], [1.3, 1.2, 0.36], '#e8b04a'),
    ...[-0.4, 0, 0.4].flatMap((x) => [-0.36, 0.04, 0.44].map((y) => P('box', [x, y - 0.04, 0.17], [0.26, 0.26, 0.06], '#c88a2a', { line: false }))),
    ...[-0.4, 0.4].map((x) => P('box', [x, 0.72, 0], [0.24, 0.3, 0.3], '#d89a3a')),
    P('ball', [0.2, 0.3, 0.2], [0.18, 0.1, 0.12], '#fff4d0', { line: false }), // a pat of butter
    ...(TRIM[level - 1] ? [P('box', [0, -0.56, 0], [1.34, 0.12, 0.4], TRIM[level - 1], { line: false })] : []),
  ],
  feet: (level = 1) => [-0.38, 0.38].flatMap((x) => [ // a pair of bread-loaf shoes
    P('ball', [x, 0, 0.05], [0.32, 0.28, 0.62], '#c98a3a'),
    P('ball', [x, 0.14, 0.12], [0.24, 0.12, 0.48], '#e8b060', { line: false }),
    P('cyl', [x, -0.24, 0.05], [0.3, 0.06], '#7a4a1a', { line: false }),
    ...(TRIM[level - 1] ? [P('cyl', [x, 0.05, -0.32], [0.18, 0.1], TRIM[level - 1], { dir: [0, 0, 1], line: false })] : []),
  ]),
};

/** Which model each food uses for its flying shots, when it differs from the food itself. */
export const SHOT_MODEL = { boba: 'pearl', seeds: 'seed' };
/** Long foods held like weapons point along +z (the renderer turns them to the swing). */
export const LONG_FOODS = new Set(['baguette', 'candycane', 'spaghetti', 'fishsticks', 'hotdog']);
