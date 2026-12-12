/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Timed effects on a fighter: buffs and debuffs from lunchboxes, skills and eating.
// Getting the same effect again refreshes it to the longer time; it never stacks.
import { FIGHTER } from '../core/config.js';
import { roleMul } from './roles.js';
import { armorMul } from '../items/armor.js';

export const STATUSES = {
  speed: { label: 'Zoomies', good: true, speed: 1.35 },
  slow: { label: 'Syrupy', good: false, speed: 0.65 },
  muddy: { label: 'Muddy', good: false, speed: 0.6 },
  power: { label: 'Spicy', good: true, damage: 1.3 },
  weak: { label: 'Sugar crash', good: false, damage: 0.7 },
  rapid: { label: 'Sugar rush', good: true, cooldown: 0.65 },
  giant: { label: 'Giant', good: true, damage: 1.2, size: 1.35, speed: 0.9 },
  shield: { label: 'Shielded', good: true }, // value = damage it can still soak
  regen: { label: 'Smoothie', good: true }, // value = health per second
  stun: { label: 'Dizzy', good: false },
  invisible: { label: 'Vanished', good: true },
  stinky: { label: 'Stinky', good: false }, // can't hide in cover
  sticky: { label: 'Sticky paws', good: false }, // can't dash
  burn: { label: 'On fire', good: false }, // value = damage per second, src = who lit it
  chilled: { label: 'Brain freeze', good: false, speed: 0.6 },
  keen: { label: 'Eagle eyes', good: true }, // sees hidden rivals
  unstoppable: { label: 'Unstoppable', good: true }, // can't be pushed or dazed
  antproof: { label: 'Ant feast', good: true }, // value = healing per second among the ants
};

/** src is the id of whoever caused it (so a burn KO gives them the kill). */
export function applyStatus(f, name, time, value = 0, src = -1) {
  if (name === 'stun') {
    if (f.status.unstoppable) return;
    time *= roleMul(f, 'stunTaken') * armorMul(f, 'stun');
  }
  // shields and healing over time grow with the health scale, so they matter as much as they did before health went up
  if (name === 'shield' || name === 'regen') value *= FIGHTER.hpScale;
  const old = f.status[name];
  f.status[name] = { time: Math.max(old?.time || 0, time), value: Math.max(old?.value || 0, value), src: src >= 0 ? src : (old?.src ?? -1) };
}

export const hasStatus = (f, name) => Boolean(f.status[name]);

/** Multiplies together one stat (speed, damage, cooldown, size) across all active effects. */
export function statMul(f, key) {
  let m = 1;
  for (const name in f.status) m *= STATUSES[name][key] ?? 1;
  return m;
}

export function tickStatuses(f, dt) {
  for (const name in f.status) {
    const s = f.status[name];
    if (name === 'regen') f.hp = Math.min(f.maxHp, f.hp + s.value * dt);
    s.time -= dt;
    if (s.time <= 0 || (name === 'shield' && s.value <= 0)) delete f.status[name];
  }
  f.r = FIGHTER.radius * statMul(f, 'size');
}

/** Lets a shield soak damage first; returns what gets through. */
export function absorbWithShield(f, amount) {
  const s = f.status.shield;
  if (!s) return amount;
  const soaked = Math.min(s.value, amount);
  s.value -= soaked;
  return amount - soaked;
}
