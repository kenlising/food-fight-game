/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// How each building and landmark looks, as lists of simple shapes. The rules only know a
// building's walls and posts (world/buildings.js); this dresses them up and adds roofs.
// Roofs (and anything above head height) are kept apart so the renderer can fade them when
// you walk inside, or hide them in first person.
import { shadeHex } from '../shared/color.js';
import { stretchY, TALL } from './stage3d.js';

const P = (shape, at, size, color, more = {}) => ({ shape, at, size, color, ...more });
const PYRAMID_HALF = 0.707; // a unit pyramid's base reaches this far from its middle

/** A four-sided roof over a w by h footprint, overhanging by `over`. */
const hipRoof = (cx, cz, w, h, y, height, over, color) => [
  P('pyramid', [cx, y, cz], [(w / 2 + over) / PYRAMID_HALF, height, (h / 2 + over) / PYRAMID_HALF], color),
  P('pyramid', [cx, y - 2, cz], [(w / 2 + over + 6) / PYRAMID_HALF, 8, (h / 2 + over + 6) / PYRAMID_HALF], shadeHex(color, 0.82), { line: false }),
];

/** One wall piece as a tall block, with a darker base band and a lighter top rail. */
function wallBlock(w, height, color, { band = shadeHex(color, 0.8), rail = shadeHex(color, 1.15) } = {}) {
  const cx = w.x + w.w / 2, cz = w.y + w.h / 2;
  return [
    P('box', [cx, height / 2, cz], [w.w, height, w.h], color),
    P('box', [cx, 9, cz], [w.w + 1, 18, w.h + 1], band, { line: false }),
    P('box', [cx, height - 2, cz], [w.w + 2, 4, w.h + 2], rail, { line: false }),
  ];
}

/** A pole from the ground up. */
const pole = (o, height, color, r = 4) => P('cyl', [o.x, 0, o.y], [r, height], color);

const LOOKS = {
  kubo(b, walls) { // bahay kubo: woven bamboo walls under a steep nipa thatch roof
    const solid = walls.flatMap((w) => wallBlock(w, 54, '#e3c784', { band: '#a8864a' }));
    return { solid, roof: hipRoof(b.x + b.w / 2, b.y + b.h / 2, b.w, b.h, 54, 66, 18, '#8f6f3e') };
  },
  store(b, walls) { // sari-sari store: painted walls, a tin roof and a red signboard
    const solid = walls.flatMap((w) => wallBlock(w, 60, '#f2d16b', { band: '#3f7fc0', rail: '#ffffff' }));
    const cx = b.x + b.w / 2, cz = b.y + b.h / 2;
    return { solid, roof: [
      P('box', [cx, 64, cz], [b.w + 24, 6, b.h + 24], '#a9b4bc'),
      P('box', [cx, 70, cz], [b.w * 0.9, 4, 10], '#c9d3dc', { line: false }),
      P('box', [cx, 84, cz], [b.w * 0.55, 22, 6], '#d8322a'),
      P('box', [cx, 84, cz], [b.w * 0.42, 8, 7], '#ffd23a', { line: false }),
    ] };
  },
  church(b, walls) { // an old Spanish-era stone church with a red tile roof and a belfry
    const solid = [];
    for (const w of walls) {
      if (w.tower) solid.push(...belfry(w, 200, '#d8c8a8', '#9a4a32'));
      else solid.push(...wallBlock(w, 92, '#d8c8a8', { band: '#b8a888' }));
    }
    return { solid, roof: hipRoof(b.x + b.w / 2, b.y + b.h / 2, b.w, b.h, 92, 96, 14, '#9a4a32') };
  },
  ruins(b, walls) { // the Cagsawa ruins: broken stone walls and the lone belfry, mossy here and there
    const solid = [];
    walls.forEach((w, i) => {
      if (w.tower) return solid.push(...belfry(w, 220, '#a8826a', null));
      const height = 38 + ((i * 37) % 58), cx = w.x + w.w / 2, cz = w.y + w.h / 2, color = i % 2 ? '#a8826a' : '#9a7660';
      solid.push(P('box', [cx, height / 2, cz], [w.w, height, w.h], color));
      solid.push(P('box', [cx, height + 5, cz], [Math.max(w.w * 0.4, 10), 10, Math.max(w.h * 0.4, 10)], shadeHex(color, 0.92))); // a ragged top
      if (i % 3 === 0) solid.push(P('ball', [cx, height * 0.4, cz], [w.w * 0.3 + 6, 10, w.h * 0.3 + 6], '#6e8a4a', { line: false })); // moss
    });
    return { solid, roof: [] };
  },
  cottage(b, walls, posts) { // a beach cottage: bamboo poles, a thatch roof and a bench
    const cx = b.x + b.w / 2, cz = b.y + b.h / 2;
    return {
      solid: [...posts.map((o) => pole(o, 58, '#a8864a')), P('box', [cx, 8, cz], [b.w * 0.6, 12, 18], '#c9a05a')],
      roof: hipRoof(cx, cz, b.w, b.h, 58, 52, 14, '#c8a868'),
    };
  },
  lifeguard(b, walls, posts) { // a tall red-and-white lifeguard tower
    const cx = b.x + b.w / 2, cz = b.y + b.h / 2;
    return {
      solid: posts.map((o) => pole(o, 92, '#f2efe6', 4)),
      roof: [
        P('box', [cx, 94, cz], [b.w, 8, b.h], '#d8322a'),
        ...[-1, 1].map((s) => P('box', [cx, 108, cz + s * (b.h / 2 - 2)], [b.w, 20, 3], '#f2efe6', { line: false })),
        ...hipRoof(cx, cz, b.w * 0.8, b.h * 0.8, 130, 30, 8, '#d8322a'),
      ],
    };
  },
  bale(b, walls, posts, small = false) { // an Ifugao house: up on posts with rat-guard discs, a steep thatch hood
    const cx = b.x + b.w / 2, cz = b.y + b.h / 2, floor = small ? 52 : 62;
    return {
      solid: posts.flatMap((o) => [pole(o, floor, '#4a3220', 5), P('cyl', [o.x, floor * 0.7, o.y], [12, 3], '#6b4423')]),
      roof: [
        P('box', [cx, floor + 3, cz], [b.w * 0.92, 6, b.h * 0.92], '#5a3a22'),
        P('box', [cx, floor + 20, cz], [b.w * 0.8, 28, b.h * 0.8], '#6b4423'),
        ...hipRoof(cx, cz, b.w * 0.8, b.h * 0.8, floor + 30, small ? 80 : 110, 22, '#a88a52'),
      ],
    };
  },
  bahaynabato(b, walls) { // Vigan's stone house: a stone ground floor, a wooden upper floor with capiz shell windows, a clay tile roof
    const solid = walls.flatMap((w) => wallBlock(w, 56, '#e8dcc4', { band: '#a8583a', rail: '#6b4423' }));
    const cx = b.x + b.w / 2, cz = b.y + b.h / 2;
    return { solid, roof: [
      P('box', [cx, 80, cz], [b.w + 16, 44, b.h + 16], '#7a4a2a'),
      ...[-0.3, 0, 0.3].flatMap((k) => [-1, 1].map((s) => P('box', [cx + k * b.w, 82, cz + s * (b.h / 2 + 8.5)], [b.w * 0.18, 24, 1.5], '#f4ecd8', { line: false }))),
      ...hipRoof(cx, cz, b.w + 16, b.h + 16, 102, 60, 12, '#b0482e'),
    ] };
  },
  ivatan(b, walls) { // a Batanes stone house: thick white limestone walls under a very thick cogon grass roof, built for typhoons
    const solid = walls.flatMap((w) => wallBlock(w, 58, '#efe8d8', { band: '#c8bea8', rail: '#d8d0bc' }));
    const cx = b.x + b.w / 2, cz = b.y + b.h / 2;
    return { solid, roof: [
      P('box', [cx, 63, cz], [b.w + 22, 10, b.h + 22], '#9a7a48'),
      ...hipRoof(cx, cz, b.w + 10, b.h + 10, 66, 92, 14, '#a8884e'),
    ] };
  },
  boardwalk(b, walls, posts) { // Cloud 9's boardwalk: a wooden deck up on stilts with a little lookout hut at the end
    const cx = b.x + b.w / 2, cz = b.y + b.h / 2, along = b.w >= b.h, short = Math.min(b.w, b.h), long = Math.max(b.w, b.h);
    const end = along ? [b.x + b.w - short / 2, cz] : [cx, b.y + b.h - short / 2];
    const rails = [-1, 1].map((s) => P('box', along ? [cx, 74, cz + s * (b.h / 2 - 2)] : [cx + s * (b.w / 2 - 2), 74, cz], along ? [long, 4, 3] : [3, 4, long], '#8a6038', { line: false }));
    return {
      solid: posts.map((o) => pole(o, 60, '#6b4a2a', 5)),
      roof: [
        P('box', [cx, 62, cz], [b.w, 6, b.h], '#a8804a'),
        ...rails,
        ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => P('cyl', [end[0] + sx * short * 0.4, 62, end[1] + sz * short * 0.4], [2.5, 34], '#6b4a2a', { line: false })),
        ...hipRoof(end[0], end[1], short * 0.9, short * 0.9, 96, 40, 10, '#c8a868'),
      ],
    };
  },
  granary(b, walls, posts) { // a rice granary: a smaller Ifugao house for storing rice
    return LOOKS.bale(b, walls, posts, true);
  },
  banca([b], walls) { // an outrigger banca pulled up on the sand
    const along = b.w >= b.h, L = along ? b.w : b.h, W = along ? b.h : b.w, cx = b.x + b.w / 2, cz = b.y + b.h / 2;
    const ax = along ? [1, 0, 0] : [0, 0, 1], at = (u, v, y) => (along ? [cx + u, y, cz + v] : [cx + v, y, cz + u]);
    const solid = [
      P('box', at(0, 0, 12), along ? [L * 0.72, 22, W] : [W, 22, L * 0.72], '#f2efe6'),
      P('box', at(0, 0, 16), along ? [L * 0.73, 5, W + 1] : [W + 1, 5, L * 0.73], '#2f7fd8', { line: false }),
      P('cone', at(L * 0.36, 0, 12), [W / 2, L * 0.14], '#f2efe6', { dir: ax }),
      P('cone', at(-L * 0.36, 0, 12), [W / 2, L * 0.14], '#f2efe6', { dir: ax.map((v) => -v) }),
    ];
    for (const side of [-1, 1]) {
      solid.push(P('cyl', at(-L * 0.42, side * (W / 2 + 44), 6), [4, L * 0.84], '#d8c8a0', { dir: ax })); // the outrigger floats
      for (const u of [-L * 0.2, L * 0.2]) solid.push(P('cyl', at(u, side * (W / 2 + 2), 22), [2.5, 44], '#8a6038', { dir: along ? [0, 0, side] : [side, 0, 0], line: false }));
    }
    return { solid, roof: [] };
  },
};

/** A square bell tower of stacked, narrowing stories with dark arched openings. cap: roof colour, or null for a ruin. */
function belfry(w, height, stone, cap) {
  const cx = w.x + w.w / 2, cz = w.y + w.h / 2, out = [];
  const stories = [[0, 0.45, 1], [0.45, 0.75, 0.86], [0.75, 1, 0.72]];
  for (const [from, to, k] of stories) {
    const h = (to - from) * height, size = w.w * k;
    out.push(P('box', [cx, from * height + h / 2, cz], [size, h, size], stone));
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      out.push(P('box', [cx + nx * size / 2, from * height + h * 0.55, cz + nz * size / 2], nx ? [2, h * 0.45, size * 0.32] : [size * 0.32, h * 0.45, 2], '#3a2a24', { line: false }));
    }
  }
  if (cap) out.push(P('pyramid', [cx, height, cz], [(w.w * 0.8) / PYRAMID_HALF / 2 + 6, 46, (w.w * 0.8) / PYRAMID_HALF / 2 + 6], cap));
  else out.push(P('ball', [cx + w.w * 0.2, height * 0.5, cz], [w.w * 0.25, 14, w.w * 0.25], '#6e8a4a', { line: false }));
  return out;
}

/** A building's parts: { solid, roof }. walls and posts: the rules' pieces of this building. */
export function buildingParts(b, walls, posts) {
  const look = LOOKS[b.kind];
  if (b.kind === 'banca') return look([walls[0] || b], walls); // a boat on the sand: already the right size
  const { solid, roof } = look ? look(b, walls, posts) : { solid: walls.flatMap((w) => wallBlock(w, 50, '#c9a05a')), roof: [] };
  return { solid: stretchY(solid, TALL.building), roof: stretchY(roof, TALL.building) }; // houses tower over the animals, as they should
}

/** A Recovery Kitchen: a little roadside stall with a big pot on the fire and an orange flag. */
export function kitchenParts() {
  return [
    P('cyl', [0, 0, 0], [46, 4], '#8a7a6a'),
    ...[[-30, -24], [30, -24], [-30, 24], [30, 24]].map(([x, z]) => P('cyl', [x, 0, z], [3, 70], '#8a6038')),
    P('box', [0, 74, 0], [86, 6, 72], '#d8322a'),
    P('box', [0, 80, 0], [70, 6, 56], '#ffffff', { line: false }),
    P('cyl', [0, 4, 0], [20, 6], '#5a4a40'), // the fire pit
    P('ball', [0, 14, 0], [24, 18, 24], '#3a3a3a'), // the pot
    P('cyl', [0, 26, 0], [22, 3], '#5a5a5a', { line: false }),
    ...[-10, 0, 10].map((x) => P('ball', [x, 8, 22], [6, 6, 6], '#ff8a3a', { line: false })), // flames
    P('cyl', [36, 0, -30], [2, 120], '#6b4423', { line: false }),
    P('box', [48, 108, -30], [24, 16, 2], '#ff8a3a', { line: false }),
  ];
}

/** A fallen teammate's lunch card: a little standing card with a coloured band (sized for one 24 tall). */
export function cardParts() {
  return [
    P('box', [0, 12, 0], [18, 24, 2], '#ffffff'),
    P('box', [0, 20, 0], [18.5, 5, 2.5], '#4aa8ff', { line: false }),
    P('box', [0, 9, 0], [10, 2, 2.5], '#e2b26a', { line: false }),
  ];
}
