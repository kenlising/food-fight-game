/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Flat cartoon drawings of the animals, foods, armor, the chef and lunchboxes for the 2D view
// and for menu icons. Everything is drawn from shapes, so there are no image files.
import { TAU } from '../shared/math.js';
import { roundRect, fillCircle, ellipsePath, INK } from '../shared/canvas.js';
import { FOODS } from '../items/foods.js';
import { shadeHex } from '../shared/color.js';

const LINE = 'rgba(40,20,10,.6)';

function outline(c, s) {
  c.lineWidth = Math.max(1.5, s * 0.16);
  c.strokeStyle = LINE;
}

/** A drink cup with a lid and straw (smoothie, shake). */
function cup(c, s, color, lid) {
  c.fillStyle = color; c.beginPath(); c.moveTo(-s * 0.6, -s * 0.7); c.lineTo(s * 0.6, -s * 0.7); c.lineTo(s * 0.45, s); c.lineTo(-s * 0.45, s); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = lid; ellipsePath(c, 0, -s * 0.75, s * 0.62, s * 0.2); c.fill(); c.stroke();
  c.fillStyle = '#fff'; c.fillRect(s * 0.1, -s * 1.4, s * 0.14, s * 0.7);
}

// One small function per food, so adding a food means adding one entry here.
// Melee foods are drawn lying along +x, so they can be swung like a sword.
const FOOD_ART = {
  roll(c, s) {
    c.fillStyle = '#e2b26a'; ellipsePath(c, 0, 0, s, s * 0.72); c.fill(); c.stroke();
    c.strokeStyle = '#f6dca8';
    for (const k of [-0.35, 0.35]) { c.beginPath(); c.moveTo(k * s - s * 0.15, -s * 0.4); c.lineTo(k * s + s * 0.15, s * 0.4); c.stroke(); }
  },
  tomato(c, s) {
    c.fillStyle = '#e0352b'; fillCircle(c, 0, 0, s); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.45)'; ellipsePath(c, -s * 0.35, -s * 0.3, s * 0.25, s * 0.15, -0.6); c.fill();
    c.fillStyle = '#3a8a2a'; c.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, q = i % 2 ? s * 0.18 : s * 0.45; c.lineTo(Math.cos(a) * q, -s * 0.75 + Math.sin(a) * q); }
    c.fill();
  },
  baguette(c, s) {
    c.fillStyle = '#d9a35a'; roundRect(c, -s * 1.5, -s * 0.4, s * 3, s * 0.8, s * 0.4); c.fill(); c.stroke();
    c.strokeStyle = '#f4d39a';
    for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * s * 0.85 - s * 0.2, s * 0.2); c.lineTo(i * s * 0.85 + s * 0.2, -s * 0.2); c.stroke(); }
  },
  croissant(c, s) {
    c.fillStyle = '#e8a64a'; c.beginPath(); c.arc(0, s * 0.35, s, Math.PI * 1.1, Math.PI * 1.9); c.arc(0, s * 0.35, s * 0.42, Math.PI * 1.9, Math.PI * 1.1, true); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = '#c47a2a';
    for (const a of [1.3, 1.5, 1.7]) { c.beginPath(); c.moveTo(Math.cos(a * Math.PI) * s * 0.45, s * 0.35 + Math.sin(a * Math.PI) * s * 0.45); c.lineTo(Math.cos(a * Math.PI) * s, s * 0.35 + Math.sin(a * Math.PI) * s); c.stroke(); }
  },
  boba(c, s) {
    c.fillStyle = '#f3dcc0'; c.beginPath(); c.moveTo(-s * 0.6, -s * 0.7); c.lineTo(s * 0.6, -s * 0.7); c.lineTo(s * 0.45, s); c.lineTo(-s * 0.45, s); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#3b2a22'; for (const [x, y] of [[-0.2, 0.7], [0.15, 0.75], [0, 0.5]]) fillCircle(c, x * s, y * s, s * 0.14);
    c.fillStyle = '#ff7eb6'; c.fillRect(-s * 0.08, -s * 1.3, s * 0.16, s * 0.7);
  },
  hotdog(c, s) {
    c.fillStyle = '#e8b56a'; roundRect(c, -s * 1.3, -s * 0.5, s * 2.6, s, s * 0.5); c.fill(); c.stroke();
    c.fillStyle = '#c8553a'; roundRect(c, -s * 1.5, -s * 0.28, s * 3, s * 0.56, s * 0.28); c.fill(); c.stroke();
    c.strokeStyle = '#ffd23a'; c.lineWidth = s * 0.12; c.beginPath();
    for (let i = 0; i <= 6; i++) c.lineTo(-s + (i / 6) * 2 * s, i % 2 ? -s * 0.08 : s * 0.08);
    c.stroke();
  },
  pbj(c, s) {
    c.fillStyle = '#f4dcae'; roundRect(c, -s, -s, s * 2, s * 1.8, s * 0.5); c.fill(); c.stroke();
    c.fillStyle = '#8a4fbf'; c.fillRect(-s * 0.8, -s * 0.15, s * 1.6, s * 0.3);
    c.fillStyle = '#b77b3e'; c.fillRect(-s * 0.8, s * 0.15, s * 1.6, s * 0.2);
  },
  popcorn(c, s) {
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-s * 0.7, -s * 0.3); c.lineTo(s * 0.7, -s * 0.3); c.lineTo(s * 0.5, s); c.lineTo(-s * 0.5, s); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#d8322a'; for (const x of [-0.35, 0.1]) c.fillRect(x * s, -s * 0.3, s * 0.22, s * 1.3);
    c.fillStyle = '#fff3c4'; for (const [x, y] of [[-0.4, -0.45], [0, -0.6], [0.4, -0.45], [-0.15, -0.85], [0.2, -0.8]]) { fillCircle(c, x * s, y * s, s * 0.3); }
  },
  candycane(c, s) {
    c.save(); c.lineCap = 'round';
    const cane = () => { c.beginPath(); c.moveTo(-s * 1.4, 0); c.lineTo(s * 0.8, 0); c.arc(s * 0.8, -s * 0.45, s * 0.45, Math.PI / 2, -Math.PI / 2, true); };
    c.lineWidth = s * 0.55; cane(); c.stroke();
    c.lineWidth = s * 0.38; c.strokeStyle = '#fff'; cane(); c.stroke();
    c.strokeStyle = '#e8394a'; c.setLineDash([s * 0.28, s * 0.28]); cane(); c.stroke();
    c.restore();
  },
  spaghetti(c, s) {
    c.save(); c.lineCap = 'round';
    for (const [w, color] of [[s * 0.42, LINE], [s * 0.24, '#f2cf6a']]) {
      c.lineWidth = w; c.strokeStyle = color;
      for (const k of [-0.2, 0, 0.2]) { c.beginPath(); for (let i = 0; i <= 12; i++) c.lineTo(-s * 1.2 + (i / 12) * s * 2.8, k * s + Math.sin(i * 1.3 + k * 9) * s * 0.18); c.stroke(); }
    }
    c.restore();
    c.fillStyle = '#8a3b2a'; fillCircle(c, -s * 1.25, 0, s * 0.42); c.stroke();
  },
  fishsticks(c, s) {
    c.fillStyle = '#e8a64a';
    for (const y of [-0.35, 0.35]) { roundRect(c, -s * 1.1, y * s - s * 0.22, s * 2.2, s * 0.44, s * 0.2); c.fill(); c.stroke(); }
    c.fillStyle = '#b8752a'; for (const y of [-0.35, 0.35]) for (const x of [-0.6, 0, 0.6]) fillCircle(c, x * s, y * s, s * 0.07);
  },
  chili(c, s) {
    c.fillStyle = '#e0352b'; c.beginPath(); c.moveTo(-s * 0.9, -s * 0.35); c.quadraticCurveTo(s * 0.3, -s * 0.6, s * 1.1, s * 0.5); c.quadraticCurveTo(s * 0.1, s * 0.2, -s * 0.9, s * 0.3); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#3a8a2a'; roundRect(c, -s * 1.25, -s * 0.25, s * 0.45, s * 0.45, s * 0.15); c.fill();
  },
  seeds(c, s) {
    c.fillStyle = '#3a8a2a'; c.beginPath(); c.arc(0, -s * 0.3, s * 1.1, 0, Math.PI); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#ff5a6a'; c.beginPath(); c.arc(0, -s * 0.3, s * 0.86, 0, Math.PI); c.closePath(); c.fill();
    c.fillStyle = '#2a1a14'; for (const [x, y] of [[-0.45, -0.1], [0, 0.05], [0.45, -0.1], [-0.2, 0.25], [0.2, 0.25]]) { ellipsePath(c, x * s, y * s, s * 0.07, s * 0.11); c.fill(); }
  },
  pizza(c, s) {
    c.fillStyle = '#f2b632'; c.beginPath(); c.moveTo(-s * 0.9, -s * 0.6); c.lineTo(s * 0.9, -s * 0.6); c.lineTo(0, s); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#c98a3a'; roundRect(c, -s, -s * 0.85, s * 2, s * 0.35, s * 0.17); c.fill(); c.stroke();
    c.fillStyle = '#d8322a'; for (const [x, y] of [[-0.3, -0.25], [0.3, -0.2], [0, 0.3]]) fillCircle(c, x * s, y * s, s * 0.16);
  },
  icecream(c, s) {
    c.fillStyle = '#e0a050'; c.beginPath(); c.moveTo(-s * 0.55, -s * 0.1); c.lineTo(s * 0.55, -s * 0.1); c.lineTo(0, s * 1.1); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#ffc2dc'; fillCircle(c, 0, -s * 0.4, s * 0.6); c.stroke();
    c.fillStyle = '#d8322a'; fillCircle(c, 0, -s * 1.02, s * 0.15);
  },
  smoothie(c, s) { cup(c, s, '#b04fbf', '#d98ae0'); c.fillStyle = '#e0352b'; fillCircle(c, -s * 0.3, -s * 0.9, s * 0.18); },
  shake(c, s) { cup(c, s, '#c99a5b', '#fff6e6'); c.fillStyle = '#d8322a'; fillCircle(c, -s * 0.25, -s * 0.95, s * 0.17); },
  jello(c, s) {
    c.fillStyle = '#4fd18a'; c.beginPath(); c.moveTo(-s, s * 0.7); c.lineTo(-s * 0.75, -s * 0.5); c.quadraticCurveTo(0, -s * 1.1, s * 0.75, -s * 0.5); c.lineTo(s, s * 0.7); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.5)'; ellipsePath(c, -s * 0.35, -s * 0.25, s * 0.15, s * 0.3, 0.3); c.fill();
  },
  fortune(c, s) {
    c.fillStyle = '#e8c07a'; c.beginPath(); c.moveTo(-s, s * 0.3); c.quadraticCurveTo(-s * 0.5, -s * 0.9, 0, -s * 0.2); c.quadraticCurveTo(s * 0.5, -s * 0.9, s, s * 0.3); c.quadraticCurveTo(0, s * 0.9, -s, s * 0.3); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.fillRect(-s * 0.1, -s * 0.05, s * 0.75, s * 0.18);
  },
  banana(c, s) {
    c.fillStyle = '#f7d64a'; c.beginPath(); c.arc(0, -s * 0.5, s * 1.1, Math.PI * 0.15, Math.PI * 0.85); c.arc(0, -s * 1.1, s * 1.3, Math.PI * 0.78, Math.PI * 0.22, true); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#5a3a1a'; fillCircle(c, Math.cos(Math.PI * 0.15) * s * 1.1, -s * 0.5 + Math.sin(Math.PI * 0.15) * s * 1.1, s * 0.12);
  },
  honey(c, s) {
    c.fillStyle = '#d9892a'; roundRect(c, -s * 0.85, -s * 0.5, s * 1.7, s * 1.45, s * 0.6); c.fill(); c.stroke();
    c.fillStyle = '#f2a91a'; roundRect(c, -s * 0.7, -s * 0.85, s * 1.4, s * 0.42, s * 0.15); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-s * 0.45, -s * 0.45); c.quadraticCurveTo(-s * 0.4, s * 0.15, -s * 0.25, 0); c.quadraticCurveTo(-s * 0.1, -s * 0.2, 0, -s * 0.45); c.fill();
  },
  kernel(c, s) { c.fillStyle = '#fff3c4'; fillCircle(c, 0, 0, s); c.stroke(); },
  soda(c, s) {
    c.fillStyle = '#4fc3ff'; roundRect(c, -s * 0.55, -s, s * 1.1, s * 2, s * 0.25); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.fillRect(-s * 0.55, -s * 0.2, s * 1.1, s * 0.4);
    c.fillStyle = '#c0c8d0'; c.fillRect(-s * 0.4, -s * 1.12, s * 0.8, s * 0.16);
  },
};
const ICON_SCALE = { baguette: 0.8, hotdog: 0.85, kernel: 0.5, candycane: 0.75, spaghetti: 0.75, fishsticks: 0.85 };
const ICON_TILT = { baguette: -0.5, hotdog: -0.4, candycane: -0.5, spaghetti: -0.4, fishsticks: -0.5, chili: -0.3 };

export function drawFood(c, type, x, y, size, rot = 0) {
  const art = FOOD_ART[type];
  if (!art) return;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  outline(c, size);
  art(c, size);
  c.restore();
}

/** A food at a comfortable size and angle for icons and ground items. */
export const drawFoodIcon = (c, type, x, y, base) => drawFood(c, type, x, y, base * (ICON_SCALE[type] ?? 1), ICON_TILT[type] ?? 0);

// Armor outlines show the level: plain, then silver, then gold.
export const LEVEL_TRIM = [LINE, '#c9d3dc', '#ffd23a'];

function trim(c, s, level) {
  c.strokeStyle = LEVEL_TRIM[level - 1];
  c.lineWidth = Math.max(1.5, s * (level > 1 ? 0.24 : 0.16));
}

const ARMOR_ART = {
  head(c, s) { // half a watermelon rind
    c.fillStyle = '#3a8a2a'; c.beginPath(); c.arc(0, s * 0.3, s, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
    c.save(); c.strokeStyle = '#7bc95a'; c.lineWidth = s * 0.12;
    for (const k of [0.4, 0.72]) { c.beginPath(); c.arc(0, s * 0.3, k * s, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
    c.restore();
    c.fillStyle = '#ff5a6a'; roundRect(c, -s * 1.05, s * 0.18, s * 2.1, s * 0.3, s * 0.15); c.fill(); c.stroke();
  },
  body(c, s) { // a waffle
    c.fillStyle = '#e8b04a'; roundRect(c, -s * 0.9, -s * 0.8, s * 1.8, s * 1.6, s * 0.3); c.fill(); c.stroke();
    c.save(); c.strokeStyle = '#c98a3a'; c.lineWidth = s * 0.12;
    for (const k of [-0.3, 0.3]) { c.beginPath(); c.moveTo(k * s, -s * 0.7); c.lineTo(k * s, s * 0.7); c.moveTo(-s * 0.8, k * s); c.lineTo(s * 0.8, k * s); c.stroke(); }
    c.restore();
  },
  feet(c, s) { // two little bread loaves
    for (const x of [-0.5, 0.5]) { c.fillStyle = '#d9a35a'; ellipsePath(c, x * s, s * 0.15, s * 0.5, s * 0.4); c.fill(); c.stroke(); }
    c.save(); c.strokeStyle = '#f4d39a'; c.lineWidth = s * 0.08;
    for (const x of [-0.5, 0.5]) { c.beginPath(); c.moveTo(x * s - s * 0.2, s * 0.05); c.lineTo(x * s + s * 0.2, s * 0.05); c.stroke(); }
    c.restore();
  },
};

export function drawArmorIcon(c, slot, x, y, s, level = 1) {
  c.save();
  c.translate(x, y);
  trim(c, s, level);
  ARMOR_ART[slot](c, s);
  c.restore();
}

/** The wandering chef: a hedgehog in a tall hat, with a steaming pot. */
export function drawChef(c, x, y, r, time) {
  c.save();
  c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,.22)'; ellipsePath(c, r * 0.4, r * 1.05, r * 1.5, r * 0.35); c.fill();
  outline(c, r * 0.6);
  // the pot, with puffs of steam
  c.fillStyle = '#8c96a0'; roundRect(c, r * 0.9, r * 0.2, r * 0.9, r * 0.75, r * 0.15); c.fill(); c.stroke();
  c.fillStyle = '#5a646e'; c.fillRect(r * 0.85, r * 0.15, r, r * 0.14);
  c.fillStyle = 'rgba(255,255,255,.7)';
  for (let i = 0; i < 3; i++) { const k = (time * 0.8 + i / 3) % 1; fillCircle(c, r * 1.35 + Math.sin(k * 9 + i) * r * 0.15, r * 0.1 - k * r * 1.2, r * (0.12 + k * 0.12)); }
  c.translate(0, Math.sin(time * 4) * 1.5);
  c.fillStyle = '#7a5236'; c.beginPath();
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, q = i % 2 ? r : r * 1.2; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#f3dcc0'; ellipsePath(c, 0, r * 0.15, r * 0.72, r * 0.62); c.fill();
  c.fillStyle = '#fff'; roundRect(c, -r * 0.45, r * 0.5, r * 0.9, r * 0.5, r * 0.15); c.fill(); c.stroke();
  for (const s of [-1, 1]) {
    c.fillStyle = '#1a1416'; fillCircle(c, s * r * 0.25, 0, r * 0.09);
    c.fillStyle = '#fff'; fillCircle(c, s * r * 0.25 - r * 0.03, -r * 0.03, r * 0.035);
    c.fillStyle = 'rgba(255,110,130,.4)'; ellipsePath(c, s * r * 0.45, r * 0.22, r * 0.12, r * 0.07); c.fill();
  }
  c.fillStyle = '#2b272c'; ellipsePath(c, 0, r * 0.2, r * 0.1, r * 0.07); c.fill();
  c.fillStyle = '#fff';
  for (const [px, py, pr] of [[-0.35, -1.25, 0.32], [0.35, -1.25, 0.32], [0, -1.42, 0.38]]) { fillCircle(c, px * r, py * r, pr * r); c.stroke(); }
  roundRect(c, -r * 0.55, -r * 1.1, r * 1.1, r * 0.38, r * 0.08); c.fill(); c.stroke();
  c.restore();
}

export function drawLunchbox(c, x, y, s, time = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(Math.sin(time * 3) * 0.08);
  outline(c, s);
  c.fillStyle = '#d8322a'; roundRect(c, -s, -s * 0.7, s * 2, s * 1.5, s * 0.25); c.fill(); c.stroke();
  c.fillStyle = '#ffd23a'; c.fillRect(-s, -s * 0.25, s * 2, s * 0.28);
  c.strokeStyle = INK; c.lineWidth = s * 0.18; c.beginPath(); c.arc(0, -s * 0.7, s * 0.45, Math.PI, 0); c.stroke();
  c.fillStyle = '#fff'; c.font = `${s * 1.1}px "Lilita One", sans-serif`; c.textAlign = 'center'; c.fillText('?', 0, s * 0.62);
  c.restore();
}

/**
 * A round, chibi animal seen from the front. opts: food (held), swing, flash,
 * blink, squash (1 = normal; below 1 is squashed flat).
 */
export function drawAnimal(c, a, x, y, r, angle, { food = null, swing = 0, flash = 0, blink = false, squash = 1, armor = null } = {}) {
  c.save();
  c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,.22)'; ellipsePath(c, 0, r * 0.88, r * 0.95, r * 0.32); c.fill();
  c.scale(1 / Math.sqrt(squash), squash);
  const hx = Math.cos(angle) * (r + 5), hy = Math.sin(angle) * (r + 5) + r * 0.15;
  const held = () => {
    if (!food) return;
    if (FOODS[food]?.kind === 'melee') {
      c.save();
      c.rotate(angle + (swing > 0 ? (swing / 0.25 - 0.5) * 2.4 : 0.7));
      drawFood(c, food, r * 1.3, 0, r * 0.36);
      c.restore();
    } else drawFood(c, food, hx, hy, r * 0.34, food === 'hotdog' || food === 'chili' ? angle : 0);
  };
  if (hy < 0) held();

  const line = () => { c.lineWidth = Math.max(2, r * 0.1); c.strokeStyle = LINE; };
  line();
  EARS[a.ear]?.(c, a, r);
  line();
  c.fillStyle = a.body; fillCircle(c, 0, 0, r); c.stroke();
  c.fillStyle = a.belly; ellipsePath(c, 0, r * 0.4, r * 0.6, r * 0.46); c.fill();
  BODY_MARKS[a.face]?.(c, a, r);
  if (armor?.body) drawArmorIcon(c, 'body', 0, r * 0.6, r * 0.38, armor.body.level);
  if (armor?.feet) drawArmorIcon(c, 'feet', 0, r * 0.86, r * 0.46, armor.feet.level);
  line();
  drawFace(c, a, r, angle, blink);
  if (armor?.head) drawArmorIcon(c, 'head', 0, r * (a.face === 'croc' ? -1.02 : -0.8), r * 0.58, armor.head.level);
  if (hy >= 0) held();
  if (flash > 0) { c.globalAlpha = Math.min(0.85, flash * 7); c.fillStyle = '#fff'; fillCircle(c, 0, 0, r); c.globalAlpha = 1; }
  c.restore();
}

/** A thick curved horn: an outline stroke, then the horn colour on top. */
function horn(c, r, color, x0, y0, cx, cy, x1, y1) {
  c.save();
  c.lineCap = 'round';
  for (const [w, col] of [[r * 0.3, LINE], [r * 0.2, color]]) {
    c.lineWidth = w; c.strokeStyle = col;
    c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1); c.stroke();
  }
  c.restore();
}

const smallEars = (c, a, r, y = -0.42) => {
  for (const s of [-1, 1]) { c.fillStyle = a.body; ellipsePath(c, s * r * 0.92, r * y, r * 0.24, r * 0.13, s * 0.3); c.fill(); c.stroke(); }
};

// Things behind the head: ears, horns and crests. One entry per style.
const EARS = {
  crescent(c, a, r) { // carabao: big horns sweeping out and back
    smallEars(c, a, r);
    for (const s of [-1, 1]) horn(c, r, '#d8cfbd', s * r * 0.3, -r * 0.72, s * r * 1.35, -r * 0.85, s * r * 1.05, -r * 1.35);
  },
  vhorns(c, a, r) { // tamaraw: short horns in a V
    smallEars(c, a, r, -0.36);
    for (const s of [-1, 1]) horn(c, r, '#9a9196', s * r * 0.22, -r * 0.78, s * r * 0.42, -r * 1.05, s * r * 0.55, -r * 1.32);
  },
  wide(c, a, r) { // tarsier: big, thin, round ears
    for (const s of [-1, 1]) {
      c.fillStyle = a.body; ellipsePath(c, s * r * 0.74, -r * 0.7, r * 0.34, r * 0.42, s * 0.35); c.fill(); c.stroke();
      c.fillStyle = '#e8b0a0'; ellipsePath(c, s * r * 0.74, -r * 0.7, r * 0.2, r * 0.27, s * 0.35); c.fill();
    }
  },
  crest(c, a, r) { // Philippine eagle: a shaggy crown of long feathers
    for (let i = 0; i < 13; i++) {
      const t = -Math.PI * 0.92 + (i / 12) * Math.PI * 0.84, len = r * (0.26 + 0.1 * Math.sin(i * 2.3)), sweep = 0.25;
      c.fillStyle = i % 3 === 1 ? a.accent : a.body;
      c.beginPath();
      c.moveTo(Math.cos(t - 0.22) * r * 0.85, Math.sin(t - 0.22) * r * 0.85);
      c.quadraticCurveTo(Math.cos(t) * (r + len * 0.8), Math.sin(t) * (r + len * 0.8), Math.cos(t + sweep) * (r + len), Math.sin(t + sweep) * (r + len));
      c.lineTo(Math.cos(t + 0.22) * r * 0.85, Math.sin(t + 0.22) * r * 0.85);
      c.closePath(); c.fill(); c.stroke();
    }
  },
  tufted(c, a, r) { // binturong: round ears with white tufts
    for (const s of [-1, 1]) {
      c.fillStyle = a.body; fillCircle(c, s * r * 0.6, -r * 0.74, r * 0.28); c.stroke();
      c.fillStyle = '#efe9df'; c.beginPath(); c.moveTo(s * r * 0.62, -r * 0.98); c.lineTo(s * r * 0.74, -r * 1.12); c.lineTo(s * r * 0.8, -r * 0.9); c.closePath(); c.fill();
    }
  },
  tall(c, a, r) { // mouse-deer: tall rounded ears
    for (const s of [-1, 1]) {
      c.fillStyle = a.body; ellipsePath(c, s * r * 0.58, -r * 0.88, r * 0.2, r * 0.4, s * 0.45); c.fill(); c.stroke();
      c.fillStyle = '#e6c09a'; ellipsePath(c, s * r * 0.58, -r * 0.88, r * 0.1, r * 0.26, s * 0.45); c.fill();
    }
  },
  cockcrest(c, a, r) { // cockatoo: a pale crest of feathers curling up and back
    for (let i = 0; i < 5; i++) {
      const t = -Math.PI / 2 + (i - 2) * 0.22, len = r * (0.75 - Math.abs(i - 2) * 0.12);
      c.fillStyle = i % 2 ? a.accent : '#fbf3c8';
      c.beginPath();
      c.moveTo(Math.cos(t - 0.18) * r * 0.8, Math.sin(t - 0.18) * r * 0.8);
      c.quadraticCurveTo(Math.cos(t) * (r + len), Math.sin(t) * (r + len) - r * 0.1, Math.cos(t + 0.3) * (r + len * 0.9), Math.sin(t + 0.3) * (r + len * 0.9));
      c.lineTo(Math.cos(t + 0.18) * r * 0.8, Math.sin(t + 0.18) * r * 0.8);
      c.closePath(); c.fill(); c.stroke();
    }
  },
  mane(c, a, r) { // warty pig: small ears and a spiky mane along the top of the head
    for (const s of [-1, 1]) { c.fillStyle = a.body; c.beginPath(); c.moveTo(s * r * 0.4, -r * 0.8); c.lineTo(s * r * 0.85, -r * 0.95); c.lineTo(s * r * 0.8, -r * 0.45); c.closePath(); c.fill(); c.stroke(); }
    c.fillStyle = a.accent; c.beginPath();
    for (let i = 0; i <= 10; i++) { const t = -Math.PI * 0.78 + (i / 10) * Math.PI * 0.56, q = i % 2 ? r * 0.9 : r * 1.32; c.lineTo(Math.cos(t) * q, Math.sin(t) * q); }
    c.closePath(); c.fill(); c.stroke();
  },
  membrane(c, a, r) { // flying lemur: gliding flaps at its sides and small round ears
    for (const s of [-1, 1]) {
      c.fillStyle = a.accent; c.beginPath(); c.moveTo(s * r * 0.6, -r * 0.55); c.quadraticCurveTo(s * r * 1.45, -r * 0.1, s * r * 1.2, r * 0.6); c.lineTo(s * r * 0.6, r * 0.6); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = a.body; fillCircle(c, s * r * 0.55, -r * 0.78, r * 0.18); c.stroke();
    }
  },
  croc(c, a, r) { // crocodile: eye bumps on top of the head (drawn again over the body)
    for (const s of [-1, 1]) { c.fillStyle = a.body; fillCircle(c, s * r * 0.42, -r * 0.64, r * 0.3); c.stroke(); }
  },
  batears(c, a, r) { // flying fox: tall pointed ears, and folded wings at its sides
    for (const s of [-1, 1]) {
      c.fillStyle = shadeHex(a.body, 0.8); c.beginPath(); c.moveTo(s * r * 0.75, -r * 0.4); c.quadraticCurveTo(s * r * 1.5, -r * 0.05, s * r * 1.15, r * 0.7);
      c.lineTo(s * r * 0.95, r * 0.45); c.lineTo(s * r * 0.82, r * 0.72); c.lineTo(s * r * 0.7, r * 0.5); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = a.body; c.beginPath(); c.moveTo(s * r * 0.3, -r * 0.82); c.lineTo(s * r * 0.58, -r * 1.3); c.lineTo(s * r * 0.74, -r * 0.6); c.closePath(); c.fill(); c.stroke();
    }
  },
  catears(c, a, r) { // leopard cat: pointed ears, dark behind with a white spot
    for (const s of [-1, 1]) {
      c.fillStyle = a.body; c.beginPath(); c.moveTo(s * r * 0.3, -r * 0.82); c.lineTo(s * r * 0.66, -r * 1.24); c.lineTo(s * r * 0.84, -r * 0.5); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#e8b0a0'; c.beginPath(); c.moveTo(s * r * 0.42, -r * 0.82); c.lineTo(s * r * 0.64, -r * 1.08); c.lineTo(s * r * 0.74, -r * 0.62); c.closePath(); c.fill();
    }
  },
  comb(c, a, r) { // junglefowl: a bright red comb on top
    c.fillStyle = a.accent; c.beginPath(); c.moveTo(-r * 0.34, -r * 0.86);
    for (const [x, y] of [[-0.3, -1.22], [-0.12, -1.04], [0, -1.32], [0.12, -1.04], [0.3, -1.22]]) c.lineTo(x * r, y * r);
    c.lineTo(r * 0.34, -r * 0.86); c.closePath(); c.fill(); c.stroke();
  },
  peacrest(c, a, r) { // peacock-pheasant: a shining blue-green crest pointing forward
    c.fillStyle = a.accent; c.beginPath(); c.moveTo(-r * 0.34, -r * 0.84); c.quadraticCurveTo(-r * 0.1, -r * 1.5, r * 0.36, -r * 1.34);
    c.quadraticCurveTo(r * 0.12, -r * 1.12, r * 0.34, -r * 0.84); c.closePath(); c.fill(); c.stroke();
  },
};

// Markings on the body, drawn before the face.
const BODY_MARKS = {
  croc(c, a, r) {
    for (const s of [-1, 1]) { c.fillStyle = a.body; fillCircle(c, s * r * 0.42, -r * 0.64, r * 0.28); }
    c.fillStyle = a.accent;
    for (const [x, y] of [[-0.62, 0.0], [0.62, 0.0], [-0.5, 0.42], [0.5, 0.42]]) { ellipsePath(c, x * r, y * r, r * 0.09, r * 0.06); c.fill(); }
  },
  pangolin(c, a, r) { // rows of overlapping scales over the back and head
    c.save();
    c.beginPath(); c.arc(0, 0, r * 0.97, 0, TAU); c.clip();
    c.fillStyle = a.body; c.strokeStyle = a.accent; c.lineWidth = Math.max(1.2, r * 0.06);
    for (let row = 0; row < 4; row++) {
      const y = -r * 0.95 + row * r * 0.24, n = 4 + row;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * r * 0.36;
        c.beginPath(); c.arc(x, y, r * 0.22, 0, Math.PI); c.fill(); c.stroke();
      }
    }
    c.restore();
    c.fillStyle = a.belly; ellipsePath(c, 0, r * 0.3, r * 0.56, r * 0.44); c.fill();
  },
  smallbeak(c, a, r) { // cockatoo: red feathers under the tail peeking out below
    c.fillStyle = '#e8382a'; ellipsePath(c, 0, r * 0.88, r * 0.3, r * 0.14); c.fill();
  },
  hornbill(c, a, r) { // black body feathers below the rufous head and neck
    c.save();
    c.beginPath(); c.arc(0, 0, r * 0.97, 0, TAU); c.clip();
    c.fillStyle = '#2a2224'; ellipsePath(c, 0, r * 0.95, r * 0.9, r * 0.32); c.fill();
    c.restore();
  },
  foxbat(c, a, r) { // the golden crown and nape
    c.save(); c.beginPath(); c.arc(0, 0, r * 0.97, 0, TAU); c.clip();
    c.fillStyle = a.accent; ellipsePath(c, 0, -r * 0.9, r * 0.62, r * 0.32); c.fill();
    c.restore();
  },
  cat(c, a, r) { // dark spots over the coat and stripes over the forehead
    c.fillStyle = a.accent;
    for (const [x, y, k] of [[-0.62, 0.1, 1], [0.62, 0.1, 1], [-0.72, -0.3, 0.8], [0.72, -0.3, 0.8], [-0.5, 0.55, 0.9], [0.5, 0.55, 0.9], [-0.25, 0.78, 0.7], [0.25, 0.78, 0.7]]) {
      ellipsePath(c, x * r, y * r, r * 0.08 * k, r * 0.06 * k); c.fill();
    }
    c.strokeStyle = a.accent; c.lineWidth = Math.max(1.2, r * 0.06);
    for (const x of [-0.14, 0.14]) { c.beginPath(); c.moveTo(x * r, -r * 0.3); c.lineTo(x * r * 1.3, -r * 0.82); c.stroke(); }
  },
  turtle(c, a, r) { // the amber-and-brown shell plates showing over the back and shoulders
    c.save(); c.beginPath(); c.arc(0, 0, r * 0.97, 0, TAU); c.clip();
    c.fillStyle = '#6a4626';
    for (const s of [-1, 1]) { ellipsePath(c, s * r * 0.86, r * 0.1, r * 0.3, r * 0.62); c.fill(); }
    c.fillStyle = a.accent;
    for (const s of [-1, 1]) for (const y of [-0.2, 0.25]) { ellipsePath(c, s * r * 0.82, y * r, r * 0.12, r * 0.16); c.fill(); }
    c.restore();
  },
  dove(c, a, r) { // the white chest with its red "bleeding heart" patch
    c.fillStyle = a.belly; ellipsePath(c, 0, r * 0.5, r * 0.56, r * 0.42); c.fill();
    c.fillStyle = a.accent; ellipsePath(c, 0, r * 0.52, r * 0.13, r * 0.17); c.fill();
  },
  rooster(c, a, r) { // golden neck feathers above the dark green chest
    c.save(); c.beginPath(); c.arc(0, 0, r * 0.97, 0, TAU); c.clip();
    c.fillStyle = '#f0a830'; for (const s of [-1, 1]) { ellipsePath(c, s * r * 0.78, r * 0.2, r * 0.26, r * 0.4, s * -0.3); c.fill(); }
    c.fillStyle = a.belly; ellipsePath(c, 0, r * 1.02, r * 0.75, r * 0.36); c.fill();
    c.restore();
  },
  spotdeer(c, a, r) { // pale spots over the dark coat
    c.fillStyle = a.accent;
    for (const [x, y] of [[-0.66, 0.1], [0.66, 0.1], [-0.74, -0.25], [0.74, -0.25], [-0.52, 0.5], [0.52, 0.5], [-0.82, 0.32], [0.82, 0.32]]) fillCircle(c, x * r, y * r, r * 0.06);
  },
  pheasant(c, a, r) { // shining eyespots of the tail peeking out below
    for (const x of [-0.42, 0, 0.42]) {
      c.fillStyle = '#c8b898'; ellipsePath(c, x * r, r * 0.88, r * 0.16, r * 0.11); c.fill();
      c.fillStyle = a.accent; ellipsePath(c, x * r, r * 0.88, r * 0.09, r * 0.07); c.fill();
    }
  },
  deer(c, a, r) { // white throat stripes
    c.strokeStyle = '#fffaf0'; c.lineWidth = Math.max(1.5, r * 0.07);
    for (const k of [0.5, 0.68]) { c.beginPath(); c.moveTo(-r * 0.3, r * k - r * 0.08); c.lineTo(0, r * k + r * 0.04); c.lineTo(r * 0.3, r * k - r * 0.08); c.stroke(); }
  },
};

/** Dark-coated animals need a light rim around their bead eyes to show up. */
const isDark = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 90;
};

// Muzzles, beaks and noses, drawn over the body.
const FACES = {
  muzzle(c, a, r) {
    c.fillStyle = a.belly; ellipsePath(c, 0, r * 0.34, r * 0.5, r * 0.24); c.fill(); c.stroke();
    c.fillStyle = '#2b272c'; for (const s of [-1, 1]) { ellipsePath(c, s * r * 0.2, r * 0.32, r * 0.05, r * 0.07, s * 0.4); c.fill(); }
  },
  tarsier(c, a, r) {
    c.fillStyle = '#5a3a2a'; ellipsePath(c, 0, r * 0.22, r * 0.07, r * 0.05); c.fill();
    c.strokeStyle = '#5a3a2a'; c.lineWidth = Math.max(1, r * 0.04);
    c.beginPath(); c.arc(0, r * 0.26, r * 0.08, 0.3, Math.PI - 0.3); c.stroke();
  },
  hookbeak(c, a, r) {
    c.fillStyle = '#8b9cb4';
    c.beginPath(); c.moveTo(-r * 0.22, r * 0.06); c.quadraticCurveTo(0, -r * 0.06, r * 0.22, r * 0.06);
    c.quadraticCurveTo(r * 0.22, r * 0.4, r * 0.04, r * 0.5); c.quadraticCurveTo(r * 0.06, r * 0.32, -r * 0.08, r * 0.3);
    c.quadraticCurveTo(-r * 0.22, r * 0.26, -r * 0.22, r * 0.06); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = a.accent; for (const s of [-1, 1]) { ellipsePath(c, s * r * 0.5, -r * 0.2, r * 0.16, r * 0.06, s * -0.3); c.fill(); }
  },
  bearcat(c, a, r) {
    c.fillStyle = '#8a8480'; ellipsePath(c, 0, r * 0.26, r * 0.3, r * 0.22); c.fill();
    c.fillStyle = '#141212'; ellipsePath(c, 0, r * 0.17, r * 0.11, r * 0.07); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = Math.max(1, r * 0.04);
    for (const s of [-1, 1]) for (const k of [-0.05, 0.07]) { c.beginPath(); c.moveTo(s * r * 0.22, r * 0.28); c.lineTo(s * r * 0.85, r * (0.2 + k * 2)); c.stroke(); }
  },
  croc(c, a, r) {
    c.fillStyle = a.body; ellipsePath(c, 0, r * 0.34, r * 0.58, r * 0.3); c.fill(); c.stroke();
    c.fillStyle = '#fff';
    for (const x of [-0.32, 0.32]) { c.beginPath(); c.moveTo(x * r - r * 0.06, r * 0.56); c.lineTo(x * r, r * 0.7); c.lineTo(x * r + r * 0.06, r * 0.56); c.fill(); }
    c.fillStyle = '#2f3a20'; for (const s of [-1, 1]) fillCircle(c, s * r * 0.12, r * 0.16, r * 0.04);
  },
  smallbeak(c, a, r) {
    c.fillStyle = '#4a4a52';
    c.beginPath(); c.moveTo(-r * 0.15, r * 0.06); c.quadraticCurveTo(0, -r * 0.02, r * 0.15, r * 0.06);
    c.quadraticCurveTo(r * 0.14, r * 0.3, 0, r * 0.36); c.quadraticCurveTo(-r * 0.14, r * 0.3, -r * 0.15, r * 0.06); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#a8c8e8'; for (const s of [-1, 1]) { ellipsePath(c, s * r * 0.34, -r * 0.12, r * 0.15, r * 0.13); c.fill(); }
  },
  pigsnout(c, a, r) {
    c.fillStyle = '#e6dccb'; ellipsePath(c, 0, r * 0.08, r * 0.5, r * 0.08); c.fill(); // the pale band across the snout
    c.fillStyle = '#8a7a74'; ellipsePath(c, 0, r * 0.33, r * 0.3, r * 0.2); c.fill(); c.stroke();
    c.fillStyle = '#2b2224'; for (const s of [-1, 1]) fillCircle(c, s * r * 0.1, r * 0.33, r * 0.05);
    c.fillStyle = a.belly; for (const s of [-1, 1]) for (const [x, y] of [[0.42, 0.05], [0.5, 0.3]]) fillCircle(c, s * r * x, r * y, r * 0.06);
    c.fillStyle = '#f4efe2'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * r * 0.28, r * 0.42); c.lineTo(s * r * 0.36, r * 0.22); c.lineTo(s * r * 0.38, r * 0.44); c.fill(); }
  },
  colugo(c, a, r) {
    c.fillStyle = a.accent; for (const s of [-1, 1]) { ellipsePath(c, s * r * 0.34, -r * 0.1, r * 0.2, r * 0.2); c.fill(); }
    c.fillStyle = '#3a2e26'; ellipsePath(c, 0, r * 0.22, r * 0.08, r * 0.06); c.fill();
  },
  hornbill(c, a, r) { // a huge curved red bill, pale at the base, with a casque on top
    c.fillStyle = a.accent;
    c.beginPath(); c.moveTo(-r * 0.26, -r * 0.02); c.quadraticCurveTo(r * 0.02, -r * 0.16, r * 0.3, 0);
    c.quadraticCurveTo(r * 0.5, r * 0.42, r * 0.26, r * 0.84); c.quadraticCurveTo(r * 0.12, r * 0.4, -r * 0.26, r * 0.22); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(90,20,20,.5)'; c.lineWidth = Math.max(1, r * 0.04);
    c.beginPath(); c.moveTo(-r * 0.22, r * 0.12); c.quadraticCurveTo(r * 0.2, r * 0.14, r * 0.27, r * 0.7); c.stroke();
    c.fillStyle = '#f2d27a'; ellipsePath(c, 0, r * 0.06, r * 0.24, r * 0.08); c.fill();
    c.strokeStyle = LINE; c.lineWidth = Math.max(2, r * 0.1);
    c.fillStyle = a.accent; c.beginPath(); c.moveTo(-r * 0.22, -r * 0.06); c.quadraticCurveTo(0, -r * 0.4, r * 0.26, -r * 0.04); c.closePath(); c.fill(); c.stroke();
  },
  pangolin(c, a, r) {
    c.fillStyle = '#5a3a28'; ellipsePath(c, 0, r * 0.24, r * 0.09, r * 0.07); c.fill();
  },
  foxbat(c, a, r) { // a fox-like snout with a dark nose
    c.fillStyle = a.belly; ellipsePath(c, 0, r * 0.3, r * 0.26, r * 0.22); c.fill(); c.stroke();
    c.fillStyle = '#1a1214'; ellipsePath(c, 0, r * 0.24, r * 0.09, r * 0.06); c.fill();
  },
  cat(c, a, r) { // a pale muzzle, pink nose and whiskers
    c.fillStyle = a.belly; for (const s of [-1, 1]) { ellipsePath(c, s * r * 0.14, r * 0.34, r * 0.18, r * 0.14); c.fill(); }
    c.fillStyle = '#d88a8a'; c.beginPath(); c.moveTo(-r * 0.08, r * 0.2); c.lineTo(r * 0.08, r * 0.2); c.lineTo(0, r * 0.28); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = Math.max(1, r * 0.035);
    for (const s of [-1, 1]) for (const k of [-0.05, 0.07]) { c.beginPath(); c.moveTo(s * r * 0.22, r * 0.34); c.lineTo(s * r * 0.8, r * (0.26 + k * 2)); c.stroke(); }
  },
  turtle(c, a, r) { // a narrow, hooked beak like a hawk's
    c.fillStyle = '#d8c890';
    c.beginPath(); c.moveTo(-r * 0.2, r * 0.12); c.quadraticCurveTo(0, r * 0.02, r * 0.2, r * 0.12);
    c.quadraticCurveTo(r * 0.18, r * 0.32, 0, r * 0.4); c.quadraticCurveTo(-r * 0.18, r * 0.32, -r * 0.2, r * 0.12); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = shadeHex(a.body, 0.7); for (const [x, y] of [[-0.42, 0.2], [0.42, 0.2], [-0.3, -0.42], [0.3, -0.42], [0, -0.55]]) { ellipsePath(c, x * r, y * r, r * 0.1, r * 0.07); c.fill(); }
  },
  dove(c, a, r) {
    c.fillStyle = '#2a2a30';
    c.beginPath(); c.moveTo(-r * 0.09, r * 0.08); c.quadraticCurveTo(0, r * 0.02, r * 0.09, r * 0.08); c.lineTo(0, r * 0.24); c.closePath(); c.fill(); c.stroke();
  },
  rooster(c, a, r) { // a yellow beak with red wattles under it
    c.fillStyle = a.accent; for (const s of [-1, 1]) { ellipsePath(c, s * r * 0.07, r * 0.36, r * 0.07, r * 0.13); c.fill(); c.stroke(); }
    c.fillStyle = '#e8c048';
    c.beginPath(); c.moveTo(-r * 0.12, r * 0.06); c.quadraticCurveTo(0, -r * 0.02, r * 0.12, r * 0.06); c.lineTo(0, r * 0.28); c.closePath(); c.fill(); c.stroke();
  },
  dugong(c, a, r) { // a big, round, whiskery snout pointing down
    c.fillStyle = a.belly; ellipsePath(c, 0, r * 0.38, r * 0.42, r * 0.3); c.fill(); c.stroke();
    c.fillStyle = a.accent; for (const s of [-1, 1]) for (const [x, y] of [[0.12, 0.3], [0.24, 0.36], [0.16, 0.46]]) fillCircle(c, s * x * r, y * r, r * 0.03);
    c.fillStyle = '#3a3a40'; for (const s of [-1, 1]) { ellipsePath(c, s * r * 0.12, r * 0.18, r * 0.05, r * 0.03); c.fill(); }
  },
  spotdeer(c, a, r) {
    c.fillStyle = a.belly; ellipsePath(c, 0, r * 0.3, r * 0.26, r * 0.2); c.fill();
    c.fillStyle = '#1e1612'; ellipsePath(c, 0, r * 0.22, r * 0.1, r * 0.07); c.fill();
  },
  pheasant(c, a, r) { // a small dark beak and a white stripe over each eye
    c.fillStyle = '#5a5a62';
    c.beginPath(); c.moveTo(-r * 0.12, r * 0.08); c.quadraticCurveTo(0, 0, r * 0.12, r * 0.08); c.lineTo(0, r * 0.3); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = '#f4f0e8'; c.lineWidth = Math.max(1.5, r * 0.07);
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * r * 0.18, -r * 0.3); c.quadraticCurveTo(s * r * 0.4, -r * 0.36, s * r * 0.58, -r * 0.24); c.stroke(); }
  },
  deer(c, a, r) {
    c.fillStyle = '#1e1612'; ellipsePath(c, 0, r * 0.2, r * 0.1, r * 0.07); c.fill();
    c.strokeStyle = '#1e1612'; c.lineWidth = Math.max(1, r * 0.04);
    c.beginPath(); c.moveTo(0, r * 0.26); c.lineTo(0, r * 0.32); c.stroke();
  },
};

// Where the eyes sit and how big they are (most animals: small shiny beads).
const EYES = { colugo: { y: -0.1, x: 0.34, size: 1.45, iris: '#5a3a24' }, hornbill: { y: -0.28, x: 0.36, size: 1 }, smallbeak: { y: -0.12, x: 0.34, size: 1 }, croc: { y: -0.64, x: 0.42, size: 1 }, tarsier: { y: -0.12, x: 0.36, size: 2.1 }, hookbeak: { y: -0.16, x: 0.32, size: 1 } };

function drawFace(c, a, r, angle, blink) {
  FACES[a.face]?.(c, a, r);
  const eye = EYES[a.face] || { y: -0.12, x: 0.34, size: 1 }, ey = eye.y * r, ex = eye.x * r, k = eye.size;
  const lx = Math.cos(angle) * r * 0.06, ly = Math.sin(angle) * r * 0.06, dark = isDark(a.body);
  for (const s of [-1, 1]) {
    if (blink) {
      c.strokeStyle = '#1a1416'; c.lineWidth = Math.max(1.5, r * 0.07);
      c.beginPath(); c.moveTo(s * ex - r * 0.09 * k, ey); c.lineTo(s * ex + r * 0.09 * k, ey); c.stroke();
      continue;
    }
    if (k > 1) { // the tarsier's huge, gentle amber eyes
      c.fillStyle = '#f2f0e8'; fillCircle(c, s * ex, ey, r * 0.1 * k); c.lineWidth = Math.max(1.5, r * 0.05); c.strokeStyle = LINE; c.stroke();
      c.fillStyle = eye.iris || '#c98a2a'; fillCircle(c, s * ex + lx, ey + ly, r * 0.075 * k);
    } else if (dark) { c.fillStyle = '#f4efe6'; fillCircle(c, s * ex, ey, r * 0.17); }
    const big = k > 1 ? 0.55 * k : 1.25, er = r * 0.1 * big; // big glossy bead eyes
    c.fillStyle = '#1a1416'; fillCircle(c, s * ex + lx, ey + ly, er);
    c.fillStyle = '#3a2a2a'; fillCircle(c, s * ex + lx, ey + ly + er * 0.3, er * 0.55);
    c.fillStyle = '#fff'; fillCircle(c, s * ex + lx - er * 0.32, ey + ly - er * 0.36, er * 0.4);
    fillCircle(c, s * ex + lx + er * 0.34, ey + ly + er * 0.34, er * 0.16);
  }
  c.fillStyle = 'rgba(255,110,130,.4)';
  for (const s of [-1, 1]) { ellipsePath(c, s * r * 0.55, r * 0.2, r * 0.13, r * 0.08); c.fill(); }
}

/** The names of the drawn parts, so tests can check the 3D models offer the same ones. */
export const LOOK_KEYS = { ears: Object.keys(EARS), faces: Object.keys(FACES), marks: Object.keys(BODY_MARKS), eyes: Object.keys(EYES) };
