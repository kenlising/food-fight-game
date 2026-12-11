/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Small colour helpers for '#rrggbb' strings, shared by the 2D and 3D views.

const parse = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const toHex = (rgb) => `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;

/** Blends two colours: k = 0 gives a, k = 1 gives b. */
export const mixHex = (a, b, k) => {
  const x = parse(a), y = parse(b);
  return toHex(x.map((v, i) => v + (y[i] - v) * k));
};

/** Darker (k < 1) or lighter (k > 1) version of a colour. */
export const shadeHex = (hex, k) => toHex(parse(hex).map((v) => v * k));

/** Perceived brightness, 0 (black) to 255 (white). */
export const brightness = (hex) => {
  const [r, g, b] = parse(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b;
};
