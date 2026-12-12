/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Buildings and landmarks that match each scenic spot. For the rules a building is only
// walls (solid rectangles with doorways) or posts (small solid circles you can walk between),
// so they block movement, sight and thrown food like any wall. Each one holds some loot inside.
// How they look (thatch roofs, stone, stilts, boats) is up to the renderer.
//
// style: 'closed' walls all round with doorways; 'broken' walls full of gaps (no roof);
// 'posts' an open hut on poles (walk right under it); 'solid' one block (a boat on the sand).
// tower: also a solid square belfry in one corner. loot: items placed inside.
export const BUILDINGS = {
  kubo: { name: 'Bahay kubo', size: [200, 170], style: 'closed', doors: 2, thick: 12, loot: 2 },
  store: { name: 'Sari-sari store', size: [230, 180], style: 'closed', doors: 2, thick: 14, loot: 3 },
  church: { name: 'Old stone church', size: [440, 280], style: 'closed', doors: 3, thick: 22, tower: true, loot: 5 },
  ruins: { name: 'Cagsawa ruins', size: [480, 300], style: 'broken', thick: 24, tower: true, loot: 4 },
  cottage: { name: 'Beach cottage', size: [170, 150], style: 'posts', loot: 1 },
  lifeguard: { name: 'Lifeguard tower', size: [100, 100], style: 'posts', loot: 1 },
  bale: { name: 'Ifugao house', size: [160, 160], style: 'posts', loot: 2 },
  granary: { name: 'Rice granary', size: [110, 110], style: 'posts', loot: 1 },
  banca: { name: 'Outrigger banca', size: [250, 46], style: 'solid', loot: 0 },
  bahaynabato: { name: 'Bahay na bato', size: [260, 200], style: 'closed', doors: 2, thick: 18, loot: 3 },
  ivatan: { name: 'Ivatan stone house', size: [220, 170], style: 'closed', doors: 2, thick: 26, loot: 3 },
  boardwalk: { name: 'Surf boardwalk', size: [340, 90], style: 'posts', loot: 1 },
};

const DOOR = 74; // doorway width: room for two animals side by side
const POST = 8; // post radius
const TOWER = 74; // belfry width

/** The four sides of a footprint as wall strips: top, bottom, left, right. */
function sides({ x, y, w, h }, t) {
  return [
    { x, y, w, h: t, along: 'x' }, { x, y: y + h - t, w, h: t, along: 'x' },
    { x, y: y + t, w: t, h: h - t * 2, along: 'y' }, { x: x + w - t, y: y + t, w: t, h: h - t * 2, along: 'y' },
  ];
}

/** Cuts gaps (each [start, length] along the strip) out of a wall strip, returning the pieces. */
function cut(strip, gaps) {
  const long = strip.along === 'x' ? strip.w : strip.h, pieces = [];
  let from = 0;
  for (const [start, len] of [...gaps].sort((a, b) => a[0] - b[0])) {
    if (start > from + 6) pieces.push([from, start - from]);
    from = Math.max(from, start + len);
  }
  if (long - from > 6) pieces.push([from, long - from]);
  return pieces.map(([s, len]) => strip.along === 'x' ? { x: strip.x + s, y: strip.y, w: len, h: strip.h } : { x: strip.x, y: strip.y + s, w: strip.w, h: len });
}

/**
 * Builds one building at a footprint centre. Returns its record plus the walls and posts to add
 * to the map. id: its number; turned: swap width and height (a quarter turn).
 */
export function makeBuilding(rng, kind, cx, cy, id, turned = rng.chance(0.5)) {
  const def = BUILDINGS[kind], [w, h] = turned ? [def.size[1], def.size[0]] : def.size;
  const b = { id, kind, x: cx - w / 2, y: cy - h / 2, w, h, roofed: def.style === 'closed' || def.style === 'posts', tower: null };
  const walls = [], posts = [], tag = { fake: false, found: false, bld: id, style: kind };
  if (def.style === 'closed' || def.style === 'broken') {
    const strips = sides(b, def.thick);
    const doorSides = def.style === 'closed' ? rng.shuffle([0, 1, 2, 3]).slice(0, def.doors) : [];
    strips.forEach((strip, i) => {
      const long = strip.along === 'x' ? strip.w : strip.h, gaps = [];
      if (doorSides.includes(i)) gaps.push([long / 2 - DOOR / 2 + rng.range(-0.2, 0.2) * long, DOOR]);
      if (def.style === 'broken') for (let g = 0; g < 2; g++) gaps.push([rng.range(0.1, 0.8) * long, rng.range(50, 90)]);
      for (const piece of cut(strip, gaps)) walls.push({ ...piece, ...tag });
    });
  } else if (def.style === 'solid') walls.push({ x: b.x, y: b.y, w, h, ...tag });
  else {
    const xs = w > 150 ? [b.x + POST, cx, b.x + w - POST] : [b.x + POST, b.x + w - POST], ys = [b.y + POST, b.y + h - POST];
    for (const px of xs) for (const py of ys) posts.push({ x: px, y: py, r: POST, c: POST, shape: 'post', bld: id });
  }
  if (def.tower) { // the belfry stands in one corner
    const corner = rng.int(0, 3), tx = corner % 2 ? b.x + w - TOWER : b.x, ty = corner < 2 ? b.y : b.y + h - TOWER;
    b.tower = { x: tx, y: ty, w: TOWER, h: TOWER };
    walls.push({ ...b.tower, ...tag, tower: true });
  }
  return { building: b, walls, posts };
}

/** Is the point inside this building's footprint? */
export const insideBuilding = (b, x, y, pad = 0) => x > b.x - pad && y > b.y - pad && x < b.x + b.w + pad && y < b.y + b.h + pad;

/** The roofed building a point is inside, or null. */
export const roofOver = (world, x, y) => (world.buildings || []).find((b) => b.roofed && insideBuilding(b, x, y)) || null;
