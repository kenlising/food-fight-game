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
import { DROP, AIRDROP, FIGHTER, LUNCH } from '../core/config.js';
import { emit } from '../core/events.js';
import { clamp, distXY, unit } from '../shared/math.js';
import { FOOD_POOL, START_FOOD, isAttackFood } from '../items/foods.js';
import { createWeapon } from '../items/inventory.js';
import { createArmor, ARMOR_SLOTS, MAX_LEVEL } from '../items/armor.js';
import { addWeaponLoot, addArmorLoot, addBoxLoot } from '../items/loot.js';
import { jumpPoint } from '../fighters/squad.js';
import { isClear } from './map.js';

/**
 * The balloon's straight route across the field at a random angle, passing near the middle of
 * the first ring. enter and exit: the stretch of the route (0 to 1) over the field and inside
 * the ring. Animals can jump any time in that stretch; at its end everyone still on board jumps.
 */
export function planDrop(rng, size, ring = { x: size / 2, y: size / 2, r: size }) {
  const a = rng.angle(), side = rng.range(-0.15, 0.15) * Math.min(ring.r, size), half = size * 0.75;
  const cx = ring.x - Math.sin(a) * side, cy = ring.y + Math.cos(a) * side;
  const ax = cx - Math.cos(a) * half, ay = cy - Math.sin(a) * half, bx = cx + Math.cos(a) * half, by = cy + Math.sin(a) * half;
  const over = (k) => {
    const x = ax + (bx - ax) * k, y = ay + (by - ay) * k;
    return x > DROP.edge && y > DROP.edge && x < size - DROP.edge && y < size - DROP.edge && distXY(x, y, ring.x, ring.y) < ring.r * 0.97;
  };
  let enter = 0, exit = 1;
  while (enter < 1 && !over(enter)) enter += 0.005;
  while (exit > enter && !over(exit)) exit -= 0.005;
  if (exit <= enter) [enter, exit] = [0.2, 0.8]; // can't happen with a sane ring, but never trap anyone on board
  // the balloon starts a little before it reaches the field, so there's a moment to look around
  const lead = Math.max(0, enter - 0.06), total = (half * 2) / DROP.speed;
  return { ax, ay, bx, by, x: ax, y: ay, angle: a, t: lead * total, time: total, enter, exit, done: false, landedAt: -1 };
}

/** Can riders jump yet? Only while the balloon is over the field, inside the ring. */
export const canJump = (drop) => Boolean(drop) && !drop.done && dropProgress(drop) >= drop.enter && dropProgress(drop) <= drop.exit;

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

/** Leaves the balloon (only while riding, over the field). Returns true if the fighter jumped. */
export function jump(world, f, forced = false) {
  if (f.air?.phase !== 'ride' || (!forced && !canJump(world.drop))) return false;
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
  if (k >= d.exit) for (const f of world.fighters) if (f.alive && f.air?.phase === 'ride') jump(world, f, true); // leaving the ring: everyone out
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
    if (intent.dash || intent.fire || intent.grab) jump(world, f);
    return;
  }
  let [mx, my] = unit(intent.mx, intent.my);
  const spot = f.human && !mx && !my && !f.solo && world.squads?.[f.team]?.spot;
  if (spot && distXY(spot.x, spot.y, f.x, f.y) > 30) [mx, my] = unit(spot.x - f.x, spot.y - f.y); // hands off: glide to the squad's landing spot
  const speed = f.animal.speed * FIGHTER.speedScale * DROP.glideSpeed;
  f.x = clamp(f.x + mx * speed * dt, f.r, world.size - f.r);
  f.y = clamp(f.y + my * speed * dt, f.r, world.size - f.r);
  if (mx || my) f.angle = Math.atan2(my, mx);
  f.air.z -= DROP.fall * dt;
  if (f.air.z > 0) return;
  f.air = null;
  f.glide = null;
  emit(world, 'touchdown', { id: f.id, x: f.x, y: f.y });
  packLunch(world, f);
}

const LUNCH_FOODS = FOOD_POOL.filter((t) => t !== START_FOOD && isAttackFood(t));
/** Drops one random fighting food a few steps from where an animal landed, somewhere clear. */
export function packLunch(world, f) {
  const { rng } = world, type = rng.pick(LUNCH_FOODS), a0 = rng.angle(), dist = rng.range(...LUNCH.dist);
  for (let i = 0; i < 6; i++) {
    const a = a0 + (i * Math.PI) / 3, x = f.x + Math.cos(a) * dist, y = f.y + Math.sin(a) * dist;
    if (x < 40 || y < 40 || x > world.size - 40 || y > world.size - 40 || !isClear(world, x, y, 14)) continue;
    addWeaponLoot(world, createWeapon(type, LUNCH.tier), x, y);
    return;
  }
  addWeaponLoot(world, createWeapon(type, LUNCH.tier), f.x, f.y); // nowhere clear nearby: right where it landed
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
