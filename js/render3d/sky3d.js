/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Things that come down from the sky, as lists of simple shapes (like the animals and stages):
// the Fiesta Balloon everyone rides in on (a hot-air balloon like the ones at the balloon
// fiesta in Clark, Pampanga), the banana leaf each animal glides down with, and the chef's air
// delivery crate. All of them point along +x; the renderer turns them.

const P = (shape, at, size, color, more = {}) => ({ shape, at, size, color, ...more });
const DOWN = [0, -1, 0];

// radius and height of the envelope (the balloon itself), where its middle sits, and where the basket hangs
export const BALLOON = { radius: 74, height: 88, middle: 42, basket: -72 };
const STRIPES = ['#d8322a', '#ffd23a', '#2f7fd8', '#ffffff', '#d8322a', '#ffd23a', '#2f7fd8'];

/** A round balloon in bright fiesta stripes, a burner, and a woven rattan basket hanging below. */
export function balloonParts() {
  const { radius: R, height: H, middle: M, basket: B } = BALLOON;
  const out = [P('ball', [0, M, 0], [R, H, R], '#ff8a5a')];
  // stripes around it: thin rings that hug the round envelope at different heights
  STRIPES.forEach((color, i) => {
    const y = M - H * 0.62 + i * H * 0.24, k = (y - M) / H;
    out.push(P('cyl', [0, y - 3, 0], [R * Math.sqrt(Math.max(0, 1 - k * k)) + 1.2, 7], color, { line: false }));
  });
  out.push(
    P('cone', [0, M - H * 0.62, 0], [R * 0.74, 22], '#d8322a', { dir: DOWN }), // the narrowing skirt
    P('cyl', [0, M + H - 2, 0], [16, 4], '#ffd23a', { line: false }), // the crown
    P('ball', [0, B + 20, 0], [6, 7, 6], '#ff9a2a', { line: false }), // the burner's flame
    P('cyl', [0, B + 14, 0], [5, 6], '#5a5a5a', { line: false }),
    // the basket: woven rattan with darker bands, a padded rim and a little pennant
    P('box', [0, B, 0], [44, 28, 44], '#c9a05a'),
    P('box', [0, B - 4, 0], [45, 4, 45], '#9a7638', { line: false }),
    P('box', [0, B + 6, 0], [45, 4, 45], '#9a7638', { line: false }),
    P('box', [0, B + 15, 0], [48, 4, 48], '#6b4423'),
    P('cyl', [20, B + 15, 20], [1, 30], '#6b4423', { line: false }),
    P('box', [27, B + 40, 20], [14, 8, 1.5], '#2f7fd8', { line: false }),
  );
  // ropes from the basket's corners up to the skirt
  for (const x of [-18, 18]) for (const z of [-18, 18]) out.push(P('cyl', [x, B + 15, z], [1.2, 26], '#6b4423', { line: false }));
  return out;
}

/** The banana leaf a gliding animal holds over its head (sized for an animal of radius 1). */
export function leafParts() {
  return [
    P('ball', [0, 1.9, 0], [1.25, 0.12, 0.55], '#3f9c4a'),
    P('box', [0, 1.97, 0], [2.4, 0.06, 0.08], '#8fd06a', { line: false }),
    P('cyl', [0, 0.6, 0], [0.05, 1.3], '#6b8a3a', { line: false }),
  ];
}

/** The chef's delivery crate, with its banana-leaf parachute and ropes. */
export function crateParts() {
  return [
    P('box', [0, 14, 0], [30, 28, 30], '#c08a50'),
    P('box', [0, 6, 0], [31, 4, 31], '#7a5532', { line: false }),
    P('box', [0, 22, 0], [31, 4, 31], '#7a5532', { line: false }),
    P('box', [0, 28.5, 0], [8, 1.5, 31], '#ffd23a', { line: false }),
    P('ball', [0, 78, 0], [46, 5, 22], '#3f9c4a'),
    P('box', [0, 81, 0], [90, 2, 3], '#8fd06a', { line: false }),
    ...[[-12, -12], [12, -12], [-12, 12], [12, 12]].map(([x, z]) => P('cyl', [x, 28, z], [0.8, 48], '#6b4423', { line: false })),
  ];
}
