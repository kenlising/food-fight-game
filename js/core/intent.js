/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// An "intent" is what one fighter wants to do this step: move, aim, attack, use a skill or ultimate...
// Players, CPUs and (later) network guests all produce the same shape.
// cleanIntent rebuilds it from scratch so bad or hostile values can never reach the rules.
import { FIGHTER } from './config.js';
import { clamp, unit } from '../shared/math.js';

const ACTIONS = ['fire', 'dash', 'skill', 'ult', 'grab', 'drop', 'eat', 'ping', 'lead', 'split'];
const FAR = 20000; // no field is anywhere near this big

export const blankIntent = (angle = 0, aimDist = 300) => ({
  mx: 0, my: 0, angle, aimDist, fire: false, dash: false, skill: false, ult: false, grab: false, drop: false, eat: false, slot: -1,
  ping: false, pingX: 0, pingY: 0, lead: false, split: false,
});

const num = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

export function cleanIntent(raw, fallbackAngle = 0) {
  const out = blankIntent(fallbackAngle);
  if (!raw || typeof raw !== 'object') return out;
  let mx = clamp(num(raw.mx, 0), -1, 1), my = clamp(num(raw.my, 0), -1, 1);
  if (Math.hypot(mx, my) > 1) [mx, my] = unit(mx, my);
  out.mx = mx;
  out.my = my;
  out.angle = num(raw.angle, fallbackAngle) % (Math.PI * 2);
  out.aimDist = clamp(num(raw.aimDist, 300), 0, 2000);
  for (const key of ACTIONS) out[key] = raw[key] === true;
  out.pingX = clamp(num(raw.pingX, 0), 0, FAR);
  out.pingY = clamp(num(raw.pingY, 0), 0, FAR);
  out.slot = Number.isInteger(raw.slot) && raw.slot >= 0 && raw.slot < FIGHTER.slots ? raw.slot : -1;
  return out;
}
