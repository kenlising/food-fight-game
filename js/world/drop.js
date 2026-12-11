/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The drop-in and the chef's air deliveries: everything that comes down from the sky.
//
// Drop-in: every match starts with all the animals riding the Fiesta Balloon across the field.
// Each one picks when to jump, then glides down on a banana leaf, steering toward a landing
// spot. Nobody can attack or be hurt in the air. The ants and the chef wait until everyone
// has landed. Whoever hasn't jumped by the end of the route is pushed out.
//
// Air deliveries: from the second ring on, a crate floats down under a banana leaf somewhere
// in the next circle. Everyone sees where it will land; when it does, it bursts open into the
// best food and armor, so it's worth fighting over.
import { DROP, AIRDROP, FIGHTER } from '../core/config.js';
import { emit } from '../core/events.js';
import { clamp, distXY, unit } from '../shared/math.js';
import { FOOD_POOL, START_FOOD } from '../items/foods.js';
import { createWeapon } from '../items/inventory.js';
import { createArmor, ARMOR_SLOTS, MAX_LEVEL } from '../items/armor.js';
import { addWeaponLoot, addArmorLoot, addBoxLoot } from '../items/loot.js';
import { jumpPoint } from '../fighters/squad.js';
import { isClear } from './map.js';

/** The balloon's straight route across the field, passing near the middle at a random angle. */
export function planDrop(rng, size) {
  const a = rng.angle(), mid = size / 2, side = rng.range(-0.15, 0.15) * size, half = size * 0.62;
  const cx = mid - Math.sin(a) * side, cy = mid + Math.cos(a) * side;
  const ax = cx - Math.cos(a) * half, ay = cy - Math.sin(a) * half, bx = cx + Math.cos(a) * half, by = cy + Math.sin(a) * half;
  return { ax, ay, bx, by, x: ax, y: ay, angle: a, t: 0, time: (half * 2) / DROP.speed, done: false, landedAt: -1 };
}

/**
 * Landing spots for CPU teams, spread as far from each other as the field allows (each new spot
 * is the candidate farthest from all the ones already taken), so the first fights take a while.
 * Returns one { x, y, jumpAt } per team: jumpAt is when along the route to jump to glide there.
 */
export function planLandings(rng, drop, size, teams) {
  const margin = size * 0.08, candidates = Array.from({ length: teams * 12 }, () => ({ x: rng.range(margin, size - margin), y: rng.range(margin, size - margin) }));
  const taken = [];
  for (let t = 0; t < teams; t++) {
    let best = candidates[0], bestD = -1;
    for (const c of candidates) {
      const d = taken.length ? Math.min(...taken.map((p) => distXY(p.x, p.y, c.x, c.y))) : rng.next();
      if (d > bestD) [best, bestD] = [c, d];
    }
    taken.push(best);
  }
  return taken.map((p) => ({ ...p, jumpAt: jumpPoint(drop, p.x, p.y) }));
}

/** How far along its route the balloon is, from 0 to 1. */
export const dropProgress = (drop) => clamp(drop.t / drop.time, 0, 1);

/** Puts a fighter on the balloon. */
export function board(f, drop) {
  f.air = { phase: 'ride', z: DROP.height };
  [f.x, f.y, f.angle] = [drop.x, drop.y, drop.angle];
}

/** Leaves the balloon (only while riding). Returns true if the fighter jumped. */
export function jump(world, f) {
  if (f.air?.phase !== 'ride') return false;
  f.air.phase = 'glide';
  emit(world, 'jump', { id: f.id, x: f.x, y: f.y });
  return true;
}

/** Moves the balloon along its route; true once every animal is on the ground. */
export function updateDrop(world, dt) {
  const d = world.drop;
  if (!d || d.done) return true;
  d.t += dt;
  const k = dropProgress(d);
  d.x = d.ax + (d.bx - d.ax) * k;
  d.y = d.ay + (d.by - d.ay) * k;
  if (k >= 1) for (const f of world.fighters) if (f.alive && f.air?.phase === 'ride') jump(world, f); // end of the line: everyone out
  if (world.fighters.every((f) => !f.air)) {
    d.done = true;
    d.landedAt = world.time;
    emit(world, 'allLanded', {});
  }
  return d.done;
}

/** One step in the air: riders go where the balloon goes; gliders sink and steer. */
export function updateAir(world, f, intent, dt) {
  const d = world.drop;
  if (f.air.phase === 'ride') {
    [f.x, f.y] = [d.x, d.y];
    if (intent.dash || intent.fire) jump(world, f);
    return;
  }
  const [mx, my] = unit(intent.mx, intent.my), speed = f.animal.speed * FIGHTER.speedScale * DROP.glideSpeed;
  f.x = clamp(f.x + mx * speed * dt, f.r, world.size - f.r);
  f.y = clamp(f.y + my * speed * dt, f.r, world.size - f.r);
  if (mx || my) f.angle = Math.atan2(my, mx);
  f.air.z -= DROP.fall * dt;
  if (f.air.z > 0) return;
  f.air = null;
  emit(world, 'touchdown', { id: f.id, x: f.x, y: f.y });
}

// ---- the chef's air deliveries ----

/** Sends a crate down somewhere in the next circle (called when a ring phase starts). */
export function sendAirdrop(world) {
  const { rng, ring } = world, n = ring.next;
  for (let i = 0; i < 30; i++) {
    const a = rng.angle(), q = rng.range(0, n.r * 0.7), x = n.x + Math.cos(a) * q, y = n.y + Math.sin(a) * q;
    if (x < 120 || y < 120 || x > world.size - 120 || y > world.size - 120 || !isClear(world, x, y, 40)) continue;
    const crate = { id: world.nextId++, x, y, z: AIRDROP.height };
    world.airdrops.push(crate);
    emit(world, 'airdropIncoming', { x, y });
    return crate;
  }
  return null;
}

/** Crates sink; one that lands bursts open into prizes around it. */
export function updateAirdrops(world, dt) {
  for (const c of world.airdrops) {
    c.z -= AIRDROP.fall * dt;
    if (c.z > 0) continue;
    const { rng } = world, prizes = FOOD_POOL.filter((t) => t !== START_FOOD);
    for (let i = 0; i < AIRDROP.foods; i++) {
      const a = (i / AIRDROP.foods) * Math.PI * 2;
      addWeaponLoot(world, createWeapon(rng.pick(prizes), 'best'), c.x + Math.cos(a) * 40, c.y + Math.sin(a) * 40);
    }
    addArmorLoot(world, createArmor(rng.pick(ARMOR_SLOTS), MAX_LEVEL), c.x, c.y + 10);
    addBoxLoot(world, c.x, c.y - 30);
    emit(world, 'airdropLanded', { x: c.x, y: c.y });
  }
  world.airdrops = world.airdrops.filter((c) => c.z > 0);
}

/** The nearest crate still in the air or just landed, within reach, for CPUs to chase. */
export function nearestAirdrop(world, f, reach = AIRDROP.lure) {
  let best = null;
  for (const c of world.airdrops) if (distXY(c.x, c.y, f.x, f.y) < reach && (!best || distXY(c.x, c.y, f.x, f.y) < distXY(best.x, best.y, f.x, f.y))) best = c;
  return best;
}
