/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// One animal on the field: creation, timers, movement and dashing.
import { FIGHTER, ULT, REVIVE, MELEE, DUAL, CLIFF } from '../core/config.js';
import { emit } from '../core/events.js';
import { unit } from '../shared/math.js';
import { START_FOOD, FOODS } from '../items/foods.js';
import { createWeapon, activeWeapon, isDualWield } from '../items/inventory.js';
import { emptyArmor, armorMul } from '../items/armor.js';
import { pushOutOfSolids } from '../world/map.js';
import { slopeSpeed, keepOffCliffs, groundAt } from '../world/terrain.js';
import { hasStatus, statMul } from './status.js';
import { roleMul } from './roles.js';

/** team: fighters on the same team can't hurt each other (in a solo match everyone is their own team). */
export function createFighter(id, animal, x, y, { human = false, brain = null, name = '', team = id } = {}) {
  return {
    id, animal, x, y, human, brain, name, team, lastHitBy: -1, lastHitAt: -99,
    r: FIGHTER.radius, hp: maxHpOf(animal), maxHp: maxHpOf(animal),
    vx: 0, vy: 0, kx: 0, ky: 0, angle: 0, aimDist: 300, moving: false,
    slots: [createWeapon(START_FOOD), null], active: 0, armor: emptyArmor(),
    cooldown: 0, dashCooldown: 0, dashTime: 0, dashDir: { x: 0, y: 0 }, skillCooldown: 0, ult: 0,
    motion: null, eating: null, status: {},
    flash: 0, swing: 0, reveal: 0, stormTimer: 0, burnTimer: 0, burrowCooldown: 0,
    alive: true, hidden: false, kills: 0, place: 0,
    air: null, downed: null, reviving: -1, solo: false, cards: [], recalling: null, // riding or gliding in; knocked down; reviving a teammate (their id); split off from the team
  };
}

/** Is b someone a can hurt? (Not yourself, not a teammate.) */
export const isFoe = (a, b) => Boolean(a && b) && a !== b && a.team !== b.team;

export function tickTimers(f, dt) {
  for (const key of ['cooldown', 'dashCooldown', 'dashTime', 'skillCooldown', 'flash', 'swing', 'reveal', 'burrowCooldown']) f[key] -= dt;
}

/** Fills the ultimate meter (fighting fills it faster; see combat.hurt). */
export const chargeUlt = (f, amount) => (f.ult = Math.min(ULT.charge, f.ult + amount));

/** True while the fighter can't act: dizzy, or mid-roll / mid-leap. */
export const isBusy = (f) => hasStatus(f, 'stun') || Boolean(f.motion);

export const knock = (f, dx, dy, force) => {
  if (hasStatus(f, 'unstoppable')) return;
  const m = force * roleMul(f, 'knockbackTaken');
  f.kx += dx * m;
  f.ky += dy * m;
};

/** Dashes along (mx, my), or the facing direction if standing still. */
export function startDash(world, f, mx, my) {
  if (f.dashCooldown > 0 || isBusy(f) || hasStatus(f, 'sticky')) return false;
  let [x, y] = unit(mx, my);
  if (!x && !y) [x, y] = [Math.cos(f.angle), Math.sin(f.angle)];
  f.dashTime = FIGHTER.dashTime;
  f.dashCooldown = FIGHTER.dashCooldown * roleMul(f, 'dashCooldown');
  f.dashDir = { x, y };
  emit(world, 'dash', { id: f.id, x: f.x, y: f.y });
  return true;
}

/** An animal's full health in a match (its listed hp, scaled up so fights last). */
export const maxHpOf = (animal) => Math.round(animal.hp * FIGHTER.hpScale);

/** Holding a melee food makes you quicker on your feet. */
const meleeStride = (f) => (FOODS[activeWeapon(f)?.type]?.role === 'melee' ? MELEE.speed * (isDualWield(f) ? DUAL.speed : 1) : 1);

export const moveSpeed = (f) =>
  meleeStride(f) * f.animal.speed * FIGHTER.speedScale * roleMul(f, 'moveSpeed') * statMul(f, 'speed') * armorMul(f, 'speed') * (f.dashTime > 0 ? FIGHTER.dashBoost : 1) * (f.eating ? FIGHTER.eatSlow : 1) * (f.downed ? REVIVE.crawl : 1);

/** Moves one step and returns how far it went versus how far it tried to go. */
export function moveFighter(world, f, mx, my, dt) {
  if (hasStatus(f, 'stun')) mx = my = 0;
  if (f.dashTime > 0) ({ x: mx, y: my } = f.dashDir);
  const [ux, uy] = unit(mx, my);
  const glide = f.glide ? CLIFF.glideSpeed : ux || uy ? slopeSpeed(world, f.x, f.y, ux, uy) : 1;
  const speed = moveSpeed(f) * glide, ox = f.x, oy = f.y, before = f.glide ? f.glide.h : groundAt(world, ox, oy);
  f.x += (mx * speed + f.kx) * dt;
  f.y += (my * speed + f.ky) * dt;
  const decay = Math.exp(-FIGHTER.knockDecay * dt);
  f.kx *= decay;
  f.ky *= decay;
  keepOffCliffs(world, f, ox, oy);
  pushOutOfSolids(world, f);
  updateGlide(world, f, before, dt);
  f.vx = (f.x - ox) / dt;
  f.vy = (f.y - oy) / dt;
  f.moving = Boolean(mx || my);
  return { moved: Math.hypot(f.x - ox, f.y - oy), expected: f.moving ? speed * dt : 0 };
}

/**
 * Walking off a cliff (or being knocked off) opens the banana leaf: instead of dropping straight to the
 * bottom, the animal floats down from where it was, steering as it goes. f.glide.h is its height.
 */
function updateGlide(world, f, before, dt) {
  const ground = groundAt(world, f.x, f.y);
  if (f.glide) {
    f.glide.h -= CLIFF.glideFall * dt;
    if (f.glide.h > ground) return;
    f.glide = null;
    emit(world, 'glideLand', { id: f.id, x: f.x, y: f.y });
  } else if (before - ground > CLIFF.glideFrom) {
    f.glide = { h: before };
    emit(world, 'glide', { id: f.id, x: f.x, y: f.y });
  }
}

export function separateFighters(fighters) {
  for (let i = 0; i < fighters.length; i++) {
    for (let j = i + 1; j < fighters.length; j++) {
      const a = fighters[i], b = fighters[j];
      if (!a.alive || !b.alive || a.air || b.air || a.motion?.kind === 'leap' || b.motion?.kind === 'leap') continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
      if (d >= min || d === 0) continue;
      const push = (min - d) / 2;
      a.x -= (dx / d) * push;
      a.y -= (dy / d) * push;
      b.x += (dx / d) * push;
      b.y += (dy / d) * push;
    }
  }
}
