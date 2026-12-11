/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Draws Food Toss in 2D with the same cartoon art as the menu: a carnival stall with three
// wooden rails, cardboard cut-outs of the animals on sticks, flying tomatoes and splats.
import { ANIMALS } from '../fighters/animals.js';
import { roundRect, fillCircle, ellipsePath, outlinedText, INK } from '../shared/canvas.js';
import { drawAnimal, drawFood, drawChef, drawLunchbox } from '../render2d/sprites.js';
import { STAGE, TOSS, multiplier } from './toss.js';

/** The stage is 800 x 500; it's scaled to fit the screen with the rest filled in. */
export function stageTransform(width, height) {
  const k = Math.min(width / STAGE.w, height / STAGE.h);
  return { k, x: (width - STAGE.w * k) / 2, y: (height - STAGE.h * k) / 2 };
}

/** A screen point to a stage point (for aiming). */
export function toStage(width, height, sx, sy) {
  const t = stageTransform(width, height);
  return { x: (sx - t.x) / t.k, y: (sy - t.y) / t.k };
}

function backdrop(c, width, height, t) {
  const sky = c.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#9fd8ff');
  sky.addColorStop(1, '#fdf1d6');
  c.fillStyle = sky;
  c.fillRect(0, 0, width, height);
  c.save();
  c.translate(t.x, t.y);
  c.scale(t.k, t.k);
  // the striped stall awning
  for (let i = 0; i < 16; i++) {
    c.fillStyle = i % 2 ? '#fff' : '#d8322a';
    c.beginPath();
    c.moveTo(i * 50, 0);
    c.lineTo(i * 50 + 50, 0);
    c.lineTo(i * 50 + 50, 44);
    c.arc(i * 50 + 25, 44, 25, 0, Math.PI);
    c.fill();
  }
  // grass behind the rails, and the wooden rails themselves
  c.fillStyle = '#86bf4f';
  c.fillRect(0, 90, STAGE.w, STAGE.h - 90);
  for (const lane of TOSS.lanes) {
    c.fillStyle = '#b08a3e';
    c.fillRect(0, lane.y, STAGE.w, 14 * lane.scale);
    c.fillStyle = '#d8b45a';
    c.fillRect(0, lane.y, STAGE.w, 4 * lane.scale);
  }
  // the counter you throw from
  c.fillStyle = '#c98a3a';
  roundRect(c, 0, 440, STAGE.w, 60, 0);
  c.fill();
  c.fillStyle = '#e8b04a';
  c.fillRect(0, 440, STAGE.w, 10);
  c.restore();
}

function cutout(c, target, time) {
  const lane = TOSS.lanes[target.lane], s = lane.scale, y = lane.y - target.rise * 46 * s + 46 * s;
  c.save();
  c.translate(target.x, 0);
  c.fillStyle = '#8a6038';
  c.fillRect(-3 * s, y, 6 * s, lane.y - y + 4);
  c.translate(0, y - 30 * s);
  if (target.hit) c.rotate(Math.min(1, target.gone * 4) * 0.9 * Math.sign(target.vx));
  c.fillStyle = '#fff';
  c.strokeStyle = INK;
  c.lineWidth = 3;
  ellipsePath(c, 0, 0, 34 * s, 34 * s);
  c.fill();
  c.stroke();
  if (target.kind === 'rival') drawAnimal(c, ANIMALS[target.animal], 0, 2 * s, 26 * s, Math.PI / 2, { blink: (time + target.id) % 3 < 0.1 });
  else if (target.kind === 'chef') drawChef(c, -4 * s, 4 * s, 17 * s, time);
  else drawLunchbox(c, 0, 0, 18 * s, time * 2);
  if (target.kind === 'box') {
    c.strokeStyle = '#ffd23a';
    c.lineWidth = 5;
    ellipsePath(c, 0, 0, 37 * s, 37 * s);
    c.stroke();
  }
  c.restore();
}

export function drawToss(c, s, width, height, time, playerAnimal) {
  const t = stageTransform(width, height);
  backdrop(c, width, height, t);
  c.save();
  c.translate(t.x, t.y);
  c.scale(t.k, t.k);
  for (const lane of [0, 1, 2]) for (const target of s.targets) if (target.lane === lane) cutout(c, target, time);
  for (const p of s.splats) {
    c.globalAlpha = Math.min(1, p.life);
    c.fillStyle = '#e0352b';
    fillCircle(c, p.x, p.y, 12);
    for (let i = 0; i < 5; i++) fillCircle(c, p.x + Math.cos(i * 1.3) * 15, p.y + Math.sin(i * 1.3) * 10, 4);
  }
  c.globalAlpha = 1;
  for (const shot of s.shots) {
    const x = shot.x0 + (shot.x1 - shot.x0) * shot.t, y = shot.y0 + (shot.y1 - shot.y0) * shot.t - Math.sin(Math.PI * shot.t) * 120;
    drawFood(c, 'tomato', x, y, 11 - shot.t * 3, time * 10);
  }
  drawAnimal(c, ANIMALS[playerAnimal], STAGE.throwX, STAGE.throwY + 6, 30, -Math.PI / 2, { blink: time % 3.3 < 0.12 });
  for (const p of s.pops) {
    c.globalAlpha = Math.min(1, p.life * 2);
    outlinedText(c, p.text, p.x, p.y - (1 - p.life) * 30, 24, p.text.startsWith('+') ? '#ffd23a' : '#ff8a7a', 'center');
  }
  c.globalAlpha = 1;
  outlinedText(c, `Score ${s.score}`, 16, 84, 30, '#fff');
  outlinedText(c, `${Math.ceil(s.time)}s`, STAGE.w - 16, 84, 30, s.time < 10 ? '#ff8a7a' : '#fff', 'right');
  if (multiplier(s) > 1) outlinedText(c, `Combo ×${multiplier(s)}`, STAGE.w / 2, 84, 26, '#ffd23a', 'center');
  if (s.time > TOSS.time - 3) outlinedText(c, 'Tap or click to throw! Skip the chef.', STAGE.w / 2, 420, 22, '#fff', 'center');
  c.restore();
  // a tall phone screen leaves the stage small, so suggest turning it
  if (height > width * 1.2) outlinedText(c, 'Turn your phone sideways for a bigger stage', width / 2, t.y / 2, Math.min(20, width / 18), '#fff', 'center');
}
