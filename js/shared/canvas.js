/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Drawing helpers shared by the game scene, the HUD and the menu icons.
import { TAU } from './math.js';

export const INK = '#2a1a14';
export const DISPLAY_FONT = '"Lilita One", "Arial Rounded MT Bold", sans-serif';

export function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r);
  else c.rect(x, y, w, h);
}

export function fillCircle(c, x, y, r) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

export function ellipsePath(c, x, y, rx, ry, rot = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, TAU);
}

/** Cartoon text with a dark outline so it reads on any background. */
export function outlinedText(c, text, x, y, size, color = '#fff', align = 'left') {
  c.font = `${size}px ${DISPLAY_FONT}`;
  c.textAlign = align;
  c.lineJoin = 'round';
  c.lineWidth = Math.max(3, size * 0.24);
  c.strokeStyle = INK;
  c.strokeText(text, x, y);
  c.fillStyle = color;
  c.fillText(text, x, y);
}

/** Paints a small tile once and returns it as a repeating fill. */
export function makePattern(c, size, paint) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = size;
  paint(tile.getContext('2d'), size);
  return c.createPattern(tile, 'repeat');
}

/** A sharp (2x) square canvas of the given CSS size, for menu icons. */
export function iconCanvas(size, paint) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size * 2;
  const c = cv.getContext('2d');
  c.scale(2, 2);
  paint(c, size);
  return cv;
}
