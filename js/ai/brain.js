/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// CPU animals. Each step a bot looks around, picks a goal (stay in the ring, put on
// armor, visit the chef, find better food, grab a lunchbox), fights whoever it can see, eats when hurt,
// uses support food and its skill when the moment suits it, and leans toward the food
// its role is good with. It returns the same intent a player would.
import { CALM_START, DIFFICULTY, ULT, VISION } from '../core/config.js';
import { blankIntent } from '../core/intent.js';
import { clamp, distXY, unit } from '../shared/math.js';
import { FOODS, isAttackFood } from '../items/foods.js';
import { attackType, eatValue, hasFreeSlot, weaponScore } from '../items/inventory.js';
import { nearestLoot, reachableWeapon } from '../items/loot.js';
import { lineOfSight } from '../world/map.js';
import { isOutside } from '../world/ring.js';
import { SKILLS, ULTS } from '../fighters/skills.js';
import { hasStatus } from '../fighters/status.js';
import { ROLES, roleMul } from '../fighters/roles.js';
import { MAX_LEVEL, upgradeTarget, wantsArmor } from '../items/armor.js';
import { nearChef } from '../world/chef.js';

const IDEAL_RANGE = { boomerang: 230, sticky: 240 };
const isFightingFood = (w) => w && isAttackFood(w.type);
const SUPPORT_VALUE = 20; // how much a CPU values a drink or trap, compared with weaponScore
const ROLE_LIKES = 1.3; // a role's favourite kind of food counts this much more
const MELEE_REACH = { tank: 180 };
const CHEF_TRIP = 1100; // how far a CPU will walk to the chef
const ARMOR_TRIP = 500; // how far a CPU will walk for better armor // switch to melee food when a target is this close
// When a CPU uses each support food: a check on (fighter, target, distance).
const SUPPORT_USE = {
  speed: (f, t, d) => t && d < 500,
  regen: (f) => f.hp < f.maxHp * 0.6,
  power: (f, t, d) => t && d < 350,
  shield: (f, t, d) => t && d < 400,
  fortune: (f, t, d) => t && d < 400,
  banana: (f, t, d) => t && d < 220,
};

/** How much a CPU wants a food: its fighting power, or a flat value for support food, plus role taste. */
function foodValue(f, w) {
  if (!w) return 0;
  const food = FOODS[w.type], base = isAttackFood(w.type) ? weaponScore(w) : SUPPORT_VALUE * Math.min(1, w.dur);
  return base * (food.role === ROLES[f.animal.role]?.prefers ? ROLE_LIKES : 1);
}

/** Is the chef here, with something to upgrade and a spare food to pay with? (CPUs keep one to fight with.) */
function wantsChef(world, f) {
  const p = world.chef.here && f.slots.every(Boolean) && upgradeTarget(f);
  return Boolean(p) && (p.level < MAX_LEVEL || p.dur < p.max * 0.6);
}

/** The slot holding the food this CPU will miss least. */
const cheapestFood = (f) => f.slots.reduce((best, w, i) => (w && (best < 0 || foodValue(f, w) < foodValue(f, f.slots[best])) ? i : best), -1);

const ultReady = (f) => f.ult >= ULT.charge;

const idealRange = (food) => (food.kind === 'melee' ? food.range * 0.4 : IDEAL_RANGE[food.kind] ?? clamp(food.range * 0.6, 120, 480));
const SWAP_MARGIN = 1.3; // a ground food must be this much better to swap for it

export function createBrain(rng, level) {
  const d = DIFFICULTY[level] || DIFFICULTY.normal;
  return {
    skill: rng.range(...d.skill), reactMul: d.react, sight: d.sight, skillUse: d.skillUse,
    target: -1, react: 0, strafe: rng.sign(), strafeTimer: 0, wanderTimer: 0, wander: null,
    seed: rng.range(0, 9), stuck: 0, unstick: 0, unstickDir: 1,
  };
}

function findTarget(world, f, b) {
  let best = null, bestD = Infinity;
  const sight = world.time < CALM_START.time ? Math.min(b.sight, CALM_START.sight) : b.sight;
  for (const t of world.fighters) {
    if (t === f || !t.alive) continue;
    const d = distXY(t.x, t.y, f.x, f.y);
    if (d < bestD && d < (t.hidden && !hasStatus(f, 'keen') ? VISION.hiddenSight * roleMul(f, 'hiddenSight') : sight) && lineOfSight(world, f.x, f.y, t.x, t.y)) [best, bestD] = [t, d];
  }
  return [best, bestD];
}

const weakestSlot = (f) => f.slots.reduce((w, s, i) => (foodValue(f, s) < foodValue(f, f.slots[w]) ? i : w), 0);

/** Melee when close (tanks reach for it sooner), otherwise the best ranged food. */
function pickSlot(f, target, d) {
  const held = f.slots.map((w, i) => ({ i, w, s: foodValue(f, w) })).filter((x) => isFightingFood(x.w)).sort((a, b) => b.s - a.s);
  if (!held.length) return -1;
  if (!target) return held[0].i;
  const melee = held.find((x) => FOODS[x.w.type].kind === 'melee');
  if (melee && d < (MELEE_REACH[f.animal.role] ?? 110)) return melee.i;
  return (held.find((x) => FOODS[x.w.type].kind !== 'melee') || held[0]).i;
}

/** The slot of a drink or trap worth using right now, or -1. */
function supportSlot(f, target, d) {
  return f.slots.findIndex((w) => {
    const food = w && FOODS[w.type];
    if (!food || isAttackFood(w.type)) return false;
    const effect = food.trap || (food.drink === 'fortune' ? 'fortune' : food.drink[0]);
    return SUPPORT_USE[effect]?.(f, target, d) && !hasStatus(f, effect);
  });
}

/** When hurt and safe, eat the least useful food. Returns its slot or -1. */
function snackSlot(f, target, d) {
  if (f.eating || f.hp >= f.maxHp * 0.4 || (target && d < 350)) return -1;
  const options = f.slots.map((w, i) => ({ w, i })).filter((x) => x.w && eatValue(x.w, f) >= 8);
  options.sort((a, b) => foodValue(f, a.w) - foodValue(f, b.w));
  return options.length ? options[0].i : -1;
}

function chooseGoal(world, f, target, d) {
  const { ring } = world, n = ring.next;
  const leaving = distXY(f.x, f.y, n.x, n.y) > n.r - 40 && (ring.shrinking || ring.timer < 10);
  if (isOutside(ring, f.x, f.y, 30) || leaving) return n;
  if (target && d < 260) return null;
  const weakest = Math.min(...f.slots.map((w) => foodValue(f, w)));
  const better = nearestLoot(world, f, 'weapon', 550, (l) => hasFreeSlot(f) || foodValue(f, l.weapon) > weakest * SWAP_MARGIN);
  const armor = nearestLoot(world, f, 'armor', ARMOR_TRIP, (l) => wantsArmor(f, l.piece));
  const chef = wantsChef(world, f) && distXY(f.x, f.y, world.chef.x, world.chef.y) < CHEF_TRIP ? world.chef : null;
  return armor || chef || better || nearestLoot(world, f, 'box', 320);
}

function engage(world, f, b, t, d, hasGoal, intent) {
  const { rng } = world, food = FOODS[attackType(f)];
  if (b.target !== t.id) {
    b.target = t.id;
    b.react = rng.range(0.2, 0.6) * (1.5 - b.skill) * b.reactMul;
  }
  const lead = food.speed ? d / (food.speed * 60) : 0;
  const ax = t.x + t.vx * lead * b.skill, ay = t.y + t.vy * lead * b.skill;
  intent.angle = Math.atan2(ay - f.y, ax - f.x) + (1 - b.skill) * 0.32 * Math.sin(world.time * 2.3 + b.seed);
  intent.aimDist = distXY(ax, ay, f.x, f.y);
  const ux = (t.x - f.x) / (d || 1), uy = (t.y - f.y) / (d || 1);
  if (!hasGoal) {
    const ideal = idealRange(food), radial = d > ideal + 40 ? 1 : d < ideal - 50 ? -0.8 : 0;
    if (b.strafeTimer <= 0) {
      b.strafe = -b.strafe;
      b.strafeTimer = rng.range(0.7, 1.8);
    }
    intent.mx = ux * radial - uy * b.strafe * 0.85;
    intent.my = uy * radial + ux * b.strafe * 0.85;
    if (f.hp < f.maxHp * 0.3 && food.kind !== 'melee') {
      intent.mx -= ux * 0.8;
      intent.my -= uy * 0.8;
    }
  }
  intent.fire = b.react <= 0 && isAttackFood(attackType(f)) && d < (food.kind === 'melee' ? food.range + t.r : food.range * 0.92);
  intent.dash = (f.flash > 0.06 && rng.chance(0.05)) || (food.kind === 'melee' && d > 120 && d < 260 && rng.chance(0.03));
  intent.skill = SKILLS[f.animal.skill].botWants(world, f, t, d) && rng.chance(b.skillUse * 0.1);
  intent.ult = ultReady(f) && ULTS[f.animal.ult].botWants(world, f, t, d) && rng.chance(b.skillUse * 0.1);
}

function wanderTo(world, f, b) {
  const n = world.ring.next;
  if (!b.wander || b.wanderTimer <= 0 || distXY(f.x, f.y, b.wander.x, b.wander.y) < 50) {
    b.wanderTimer = world.rng.range(2, 5);
    const a = world.rng.angle(), q = world.rng.range(0, n.r * 0.75);
    b.wander = { x: n.x + Math.cos(a) * q, y: n.y + Math.sin(a) * q };
  }
  return b.wander;
}

export function think(world, f, dt) {
  const b = f.brain, intent = blankIntent(f.angle, f.aimDist);
  b.strafeTimer -= dt;
  b.wanderTimer -= dt;
  b.unstick -= dt;
  b.react -= dt;

  const [target, d] = findTarget(world, f, b);
  if (!target) b.target = -1;
  intent.slot = pickSlot(f, target, d);

  const snack = snackSlot(f, target, d);
  if (snack >= 0) [intent.slot, intent.eat] = [snack, true];

  const ground = !target && !hasFreeSlot(f) && reachableWeapon(world, f);
  if (ground && foodValue(f, ground.weapon) > foodValue(f, f.slots[weakestSlot(f)]) * SWAP_MARGIN) {
    [intent.slot, intent.grab] = [weakestSlot(f), true];
  }

  if (nearChef(world, f) && wantsChef(world, f)) [intent.slot, intent.grab] = [cheapestFood(f), true];

  const goal = chooseGoal(world, f, target, d);
  if (target) engage(world, f, b, target, d, Boolean(goal), intent);
  const support = snack < 0 ? supportSlot(f, target, d) : -1;
  if (support >= 0 && world.rng.chance(0.05)) [intent.slot, intent.fire] = [support, true];
  else if (SKILLS[f.animal.skill].botWants(world, f, null, Infinity) && world.rng.chance(b.skillUse * 0.02)) intent.skill = true;
  if (!target && ultReady(f) && ULTS[f.animal.ult].botWants(world, f, null, Infinity) && world.rng.chance(b.skillUse * 0.02)) intent.ult = true;

  const dest = goal || (target ? null : wanderTo(world, f, b));
  if (dest) {
    [intent.mx, intent.my] = unit(dest.x - f.x, dest.y - f.y);
    if (!target) intent.angle = Math.atan2(intent.my, intent.mx);
  }
  [intent.mx, intent.my] = unit(intent.mx, intent.my);
  if (b.unstick > 0) [intent.mx, intent.my] = [-intent.my * b.unstickDir, intent.mx * b.unstickDir];
  return intent;
}

/** Notices when a bot is pushing into a wall and makes it sidestep for a moment. */
export function trackStuck(b, { moved, expected }, dt, rng) {
  if (expected > 0 && moved < expected * 0.35) {
    b.stuck += dt;
    if (b.stuck > 0.35) {
      b.unstick = 0.6;
      b.unstickDir = rng.sign();
      b.stuck = 0;
    }
  } else b.stuck = 0;
}
