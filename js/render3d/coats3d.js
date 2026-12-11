/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Coat textures made from numbers (no image files): fine fur strands, feathers laid like
// roof tiles, scales and wrinkly skin. Each is a square of heights from 0 to 255 that the kit
// lays on as a light colour variation and fine bumps, so nothing looks like smooth plastic.

const hash = (x, y, seed) => {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

// Value noise that wraps around, so the texture repeats without a seam.
function noise(x, y, cells, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const w = (v) => ((v % cells) + cells) % cells;
  const at = (i, j) => hash(w(x0 + i), w(y0 + j), seed);
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * sx, bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * sx;
  return top + (bottom - top) * sy;
}

const PATTERNS = {
  // short strands running down the body
  fur: (u, v) => 0.55 * noise(u * 32, v * 6, 32, 1) + 0.45 * noise(u * 64, v * 12, 64, 2),
  // rows of rounded feather tips, each row offset like roof tiles
  feather: (u, v) => {
    const rows = 8, row = Math.floor(v * rows), x = u * 10 + (row % 2) * 0.5, fy = v * rows - row;
    const fx = x - Math.floor(x) - 0.5;
    return Math.min(1, Math.max(0, 1 - Math.hypot(fx * 1.4, fy) * 1.1)) * 0.8 + 0.2 * noise(u * 40, v * 40, 40, 3);
  },
  // bumpy cells: the middle of each scale is raised
  scale: (u, v) => {
    const cells = 12, row = Math.floor(v * cells), x = u * cells + (row % 2) * 0.5;
    const fx = x - Math.floor(x) - 0.5, fy = v * cells - row - 0.5;
    return Math.max(0, 1 - Math.hypot(fx, fy) * 1.8);
  },
  // soft folds, like a carabao's thick skin
  skin: (u, v) => 0.5 + 0.3 * Math.sin((v * 7 + noise(u * 6, v * 6, 6, 4) * 1.5) * Math.PI * 2) + 0.2 * noise(u * 48, v * 48, 48, 5),
};
export const COAT_KINDS = Object.keys(PATTERNS);

/** The coat as size x size heights (0 to 255), row by row. Always the same for the same kind. */
export function coatPixels(kind, size = 64) {
  const pattern = PATTERNS[kind] || PATTERNS.fur, out = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) out[y * size + x] = Math.round(Math.min(1, Math.max(0, pattern(x / size, y / size))) * 255);
  }
  return out;
}
