/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The two food slots each animal carries: choosing, storing, wearing down,
// breaking and eating food.
import { FIGHTER } from '../core/config.js';
import { emit } from '../core/events.js';
import { FOODS, PAW, foodDps } from './foods.js';
import { QUALITY, weaponPower, freshness } from './quality.js';
import { roleMul } from '../fighters/roles.js';
import { comboKey } from './combos.js';

export function createWeapon(type, tier = 'good', fresh = 1) {
  const max = Math.round(FOODS[type].durability * QUALITY[tier].durability);
  return { type, tier, dur: max * fresh, max };
}

export const activeWeapon = (f) => f.slots[f.active] || null;
export const attackType = (f) => activeWeapon(f)?.type || PAW;
export const hasFreeSlot = (f) => f.slots.some((s) => !s);
/** Two of the same melee food, one in each paw: dual wielding (see DUAL in config.js). */
export const isDualWield = (f) => {
  const [a, b] = f.slots;
  return Boolean(a && b && a.type === b.type && FOODS[a.type].kind === 'melee' && !FOODS[a.type].natural);
};

/** Two different melee foods that make a combo attack: the combo's key (see combos.js), or null. */
export const comboOf = (f) => {
  const [a, b] = f.slots;
  if (!a || !b || FOODS[a.type].kind !== 'melee' || FOODS[b.type].kind !== 'melee') return null;
  return comboKey(a.type, b.type);
};

export function selectSlot(f, i) {
  if (i >= 0 && i < f.slots.length) f.active = i;
}

/** If the chosen slot is empty but the other isn't, switch to the full one. */
export function autoSelect(f) {
  if (f.slots[f.active]) return;
  const other = f.slots.findIndex(Boolean);
  if (other >= 0) f.active = other;
}

/** Puts food in the chosen slot if empty, else any empty slot. Returns false when full. */
export function storeWeapon(f, weapon) {
  const i = f.slots[f.active] ? f.slots.findIndex((s) => !s) : f.active;
  if (i < 0) return false;
  f.slots[i] = weapon;
  return true;
}

export function takeActive(f) {
  const weapon = f.slots[f.active];
  f.slots[f.active] = null;
  return weapon;
}

/** Wears a slot down; at zero the food breaks (or has rotted) and the slot empties. */
export function wear(world, f, i, amount) {
  const w = f.slots[i];
  if (!w) return;
  w.dur -= amount;
  if (w.dur > 0) return;
  f.slots[i] = null;
  emit(world, 'break', { id: f.id, x: f.x, y: f.y, food: w.type });
  autoSelect(f);
}

export function spoilHeld(world, f, dt) {
  f.slots.forEach((w, i) => w && wear(world, f, i, FOODS[w.type].spoil * dt));
}

/** Health from eating: better and fresher food heals more (and Support animals heal extra). */
export const eatValue = (w, f) =>
  Math.round(FOODS[w.type].heal * FIGHTER.eatScale * QUALITY[w.tier].power * (0.4 + 0.6 * freshness(w)) * (f ? roleMul(f, 'eatHeal') : 1));

export function startEating(world, f) {
  if (f.eating || !activeWeapon(f)) return false;
  const w = takeActive(f);
  f.eating = { time: FIGHTER.eatTime, heal: eatValue(w, f), food: w.type };
  emit(world, 'eat', { id: f.id, x: f.x, y: f.y, food: w.type });
  autoSelect(f);
  return true;
}

export function updateEating(world, f, dt) {
  const e = f.eating;
  if (!e) return;
  e.time -= dt;
  if (e.time > 0) return;
  f.hp = Math.min(f.maxHp, f.hp + e.heal);
  emit(world, 'healed', { id: f.id, x: f.x, y: f.y, amount: e.heal, food: e.food });
  f.eating = null;
}

/** How good a food is to fight with right now (used by CPUs). */
export const weaponScore = (w) => (w ? foodDps(w.type) * weaponPower(w) * Math.min(1, w.dur / 4) : 0);
