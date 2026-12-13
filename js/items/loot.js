/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Things lying on the ground: food (with its quality and wear), armor and lunchboxes.
// Covers placing, auto-pickup, grabbing/swapping, dropping, rotting and respawning.
import { LOOT, ARMOR_LOOT, MAP_SIZE, PLACES } from '../core/config.js';
import { emit } from '../core/events.js';
import { distXY, removeWhere } from '../shared/math.js';
import { FOODS, FOOD_POOL, START_FOOD } from './foods.js';
import { rollTier } from './quality.js';
import { BOXES } from './powerups.js';
import { ARMOR_SLOTS, createArmor, wantsArmor } from './armor.js';
import { createWeapon, storeWeapon, takeActive, hasFreeSlot, autoSelect, isDualWield, comboOf } from './inventory.js';
import { applyStatus } from '../fighters/status.js';
import { freeSpot, insideMap, isClear } from '../world/map.js';
import { BUILDINGS } from '../world/buildings.js';
import { isOutside } from '../world/ring.js';

const DROP_LOCK = 1.5; // seconds before you auto-pick up what you just dropped

export function addWeaponLoot(world, weapon, x, y, lockId = -1) {
  world.loot.push({ id: world.nextId++, kind: 'weapon', weapon, x, y, lockId, lockUntil: world.time + DROP_LOCK });
}

export function addArmorLoot(world, piece, x, y, lockId = -1) {
  world.loot.push({ id: world.nextId++, kind: 'armor', piece, x, y, lockId, lockUntil: world.time + DROP_LOCK });
}

const randomArmor = (rng, slot = rng.pick(ARMOR_SLOTS)) => createArmor(slot, rng.chance(ARMOR_LOOT.level2Chance) ? 2 : 1);

export const addBoxLoot = (world, x, y) => world.loot.push({ id: world.nextId++, kind: 'box', x, y });

/** Bigger fields hold more loot, by area. */
const byArea = (world, n) => Math.round(n * (world.size / MAP_SIZE) ** 2);

export function seedLoot(world) {
  const { rng } = world;
  for (let i = 0; i < byArea(world, LOOT.startWeapons); i++) {
    const spot = freeSpot(rng, world, 16, 10);
    if (spot) addWeaponLoot(world, createWeapon(FOOD_POOL[i % FOOD_POOL.length], rollTier(rng)), spot.x, spot.y);
  }
  for (let i = 0; i < byArea(world, LOOT.startBoxes); i++) {
    const spot = freeSpot(rng, world, 16, 10);
    if (spot) addBoxLoot(world, spot.x, spot.y);
  }
  for (let i = 0; i < byArea(world, ARMOR_LOOT.start); i++) {
    const spot = freeSpot(rng, world, 16, 10);
    if (spot) addArmorLoot(world, randomArmor(rng, ARMOR_SLOTS[i % ARMOR_SLOTS.length]), spot.x, spot.y);
  }
  // Buildings have food and the odd armor piece lying around inside.
  for (const b of world.buildings || []) {
    const def = BUILDINGS[b.kind], pad = Math.max(30, (def?.thick || 0) + 18); // stay clear of thick walls
    for (let i = 0; i < (def?.loot || 0); i++) {
      let x = 0, y = 0, tries = 0;
      do { x = rng.range(b.x + pad, b.x + b.w - pad); y = rng.range(b.y + pad, b.y + b.h - pad); } while (!isClear(world, x, y, 16) && ++tries < 4);
      if (tries >= 4) continue;
      if (rng.chance(0.25)) addArmorLoot(world, randomArmor(rng), x, y);
      else addWeaponLoot(world, createWeapon(rng.pick(FOOD_POOL), rollTier(rng)), x, y);
    }
  }
  // Secret rooms hide a best-quality food, a level 2 armor piece and a lunchbox.
  const prizes = FOOD_POOL.filter((t) => t !== START_FOOD);
  // A village's plaza has extra food (often better quality) and a lunchbox: worth dropping in for, and fighting over.
  for (const p of world.places || []) {
    if (p.kind !== 'village') continue;
    for (let i = 0; i < PLACES.plazaLoot; i++) {
      const a = rng.angle(), d = rng.range(25, PLACES.plaza - 30);
      addWeaponLoot(world, createWeapon(rng.pick(prizes), rng.chance(0.5) ? 'better' : rollTier(rng)), p.x + Math.cos(a) * d, p.y + Math.sin(a) * d);
    }
    addBoxLoot(world, p.x, p.y);
  }
  for (const room of world.rooms) {
    addWeaponLoot(world, createWeapon(rng.pick(prizes), 'best'), room.x - 40, room.y);
    addBoxLoot(world, room.x + 40, room.y);
    addArmorLoot(world, createArmor(rng.pick(ARMOR_SLOTS), 2), room.x, room.y + 40);
  }
}

export function nearestLoot(world, f, kind, maxDist, accept = () => true) {
  let best = null, bestD = maxDist;
  for (const item of world.loot) {
    if (item.kind !== kind) continue;
    const dx = item.x - f.x, dy = item.y - f.y;
    if (dx >= bestD || dx <= -bestD || dy >= bestD || dy <= -bestD) continue; // cheap checks first: most loot is far away
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < bestD && accept(item)) [best, bestD] = [item, d];
  }
  return best;
}

export const reachableWeapon = (world, f) => nearestLoot(world, f, 'weapon', f.r + LOOT.reach);

export function dropActive(world, f) {
  const weapon = takeActive(f);
  if (!weapon) return false;
  const d = LOOT.dropDistance;
  addWeaponLoot(world, weapon, f.x + Math.cos(f.angle) * d, f.y + Math.sin(f.angle) * d, f.id);
  emit(world, 'drop', { id: f.id, x: f.x, y: f.y, food: weapon.type });
  autoSelect(f);
  return true;
}

/** Picks up the closest food in reach: into a free slot, or swapped with the held one. */
export function grabNearest(world, f) {
  const item = reachableWeapon(world, f);
  if (!item) return false;
  if (storeWeapon(f, item.weapon)) world.loot.splice(world.loot.indexOf(item), 1);
  else {
    const old = takeActive(f);
    f.slots[f.active] = item.weapon;
    Object.assign(item, { weapon: old, lockId: f.id, lockUntil: world.time + DROP_LOCK });
  }
  emit(world, 'pickup', { id: f.id, x: f.x, y: f.y, food: f.slots[f.active]?.type, dual: isDualWield(f), combo: comboOf(f) });
  return true;
}

export function openBox(world, f) {
  const box = world.rng.weighted(BOXES);
  if (box.status) applyStatus(f, ...box.status);
  if (box.action === 'drop') dropActive(world, f);
  emit(world, 'power', { id: f.id, x: f.x, y: f.y, box: box.id, good: box.good });
}

/** Puts on a piece of armor; a piece it replaces is left on the ground. */
function wearArmor(world, f, piece) {
  const old = f.armor[piece.slot];
  f.armor[piece.slot] = piece;
  if (old) addArmorLoot(world, old, f.x, f.y + 30, f.id);
  emit(world, 'armorUp', { id: f.id, x: f.x, y: f.y, slot: piece.slot, level: piece.level });
}

/** Walking over loot: lunchboxes open, food fills an empty slot, and better armor goes on. */
export function collectLoot(world, f) {
  const reach = f.r + LOOT.reach;
  removeWhere(world.loot, (item) => {
    if (Math.abs(item.x - f.x) > reach || Math.abs(item.y - f.y) > reach || distXY(item.x, item.y, f.x, f.y) > reach) return false;
    if (item.kind === 'box') {
      openBox(world, f);
      return true;
    }
    const locked = item.lockId === f.id && world.time < item.lockUntil;
    if (item.kind === 'armor') {
      if (locked || !wantsArmor(f, item.piece)) return false;
      wearArmor(world, f, item.piece);
      return true;
    }
    if (locked || !hasFreeSlot(f)) return false;
    storeWeapon(f, item.weapon);
    autoSelect(f);
    emit(world, 'pickup', { id: f.id, x: f.x, y: f.y, food: item.weapon.type, dual: isDualWield(f), combo: comboOf(f) });
    return true;
  });
}

/** Food on the ground rots slowly and disappears when it's gone off completely. */
export function spoilLoot(world, dt) {
  removeWhere(world.loot, (item) => {
    if (item.kind !== 'weapon') return false;
    item.weapon.dur -= FOODS[item.weapon.type].spoil * LOOT.groundSpoil * dt;
    return item.weapon.dur <= 0;
  });
}

/** Every few seconds, drops a new food, armor piece or lunchbox somewhere inside the ring. */
export function respawnLoot(world, dt) {
  world.lootTimer -= dt;
  if (world.lootTimer > 0) return;
  world.lootTimer = LOOT.respawnEvery / Math.max(1, (world.size / MAP_SIZE) ** 2);
  const { rng, ring } = world, roll = rng.next();
  const kind = roll < LOOT.boxChance ? 'box' : roll < LOOT.boxChance + ARMOR_LOOT.chance ? 'armor' : 'weapon';
  const limit = byArea(world, { box: LOOT.maxBoxes, armor: ARMOR_LOOT.max, weapon: LOOT.maxWeapons }[kind]);
  if (world.loot.filter((l) => l.kind === kind).length >= limit) return;
  const a = rng.angle(), q = rng.range(0, ring.r * 0.8), x = ring.x + Math.cos(a) * q, y = ring.y + Math.sin(a) * q;
  if (!insideMap(world, x, y, 60) || !isClear(world, x, y, 20) || isOutside(ring, x, y, 20)) return;
  if (kind === 'box') addBoxLoot(world, x, y);
  else if (kind === 'armor') addArmorLoot(world, randomArmor(rng), x, y);
  else addWeaponLoot(world, createWeapon(rng.pick(FOOD_POOL), rollTier(rng)), x, y);
}
