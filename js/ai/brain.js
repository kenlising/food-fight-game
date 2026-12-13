/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// CPU animals. Each step a bot looks around, picks a goal (stay in the ring, put on
// armor, visit the chef, find better food, grab a lunchbox, keep up with its team), fights a rival it can see, eats when hurt,
// uses support food and its skill when the moment suits it, and leans toward the food
// its role is good with. It returns the same intent a player would.
import { CALM_START, DIFFICULTY, ULT, VISION, DROP, FIGHTER, REVIVE, MELEE } from '../core/config.js';
import { blankIntent } from '../core/intent.js';
import { clamp, distXY, unit } from '../shared/math.js';
import { FOODS, isAttackFood } from '../items/foods.js';
import { steerToward, wallBetween, gaveUpOn } from './nav.js';
import { attackType, eatValue, hasFreeSlot, weaponScore, isDualWield } from '../items/inventory.js';
import { comboKey } from '../items/combos.js';
import { nearestLoot, reachableWeapon } from '../items/loot.js';
import { lineOfSight, insideMap } from '../world/map.js';
import { isOutside } from '../world/ring.js';
import { SKILLS, ULTS } from '../fighters/skills.js';
import { hasStatus } from '../fighters/status.js';
import { ROLES, roleMul } from '../fighters/roles.js';
import { MAX_LEVEL, upgradeTarget, wantsArmor } from '../items/armor.js';
import { nearChef } from '../world/chef.js';
import { isFoe } from '../fighters/fighter.js';
import { dropProgress, nearestAirdrop } from '../world/drop.js';
import { reviveTarget } from '../fighters/revive.js';
import { teamPing } from '../world/pings.js';
import { squadLeader, landingSpot } from '../fighters/squad.js';
import { cardInReach, kitchenInReach } from '../world/recovery.js';

// How a CPU picks who to fight. Lower scores win; a score starts as the distance.
const TARGET = {
  scanEvery: 0.3, // seconds between looking around for someone better (it keeps its target meanwhile)
  keep: 0.7, // the current target counts as this much closer, so CPUs don't flip-flop
  revenge: 0.55, // whoever hurt it lately counts as this much closer
  revengeTime: 3,
  crowd: 0.5, // each other CPU already fighting someone makes them count this much further away
  weak: 0.3, // up to this much closer when badly hurt
  downed: 1.8, // a knocked-down rival matters less than one still fighting (but gets finished off)
};
// Team play: how far a CPU lets its team leader get, and how far it runs to help a teammate.
const TEAM = { follow: 300, rejoin: 520, helpRange: 900, helpTime: 2.5, reviveRange: 700, pingEvery: 6, cardRange: 1400 };

/** Seconds since this match's animals hit the ground (the drop-in doesn't count as fighting time). */
const fightTime = (world) => (!world.drop ? world.time : world.drop.done ? world.time - world.drop.landedAt : 0);

const IDEAL_RANGE = { boomerang: 230, sticky: 240 };
const isFightingFood = (w) => w && isAttackFood(w.type);
const SUPPORT_VALUE = 20; // how much a CPU values a drink or trap, compared with weaponScore
const ROLE_LIKES = 1.3; // a role's favourite kind of food counts this much more
const MELEE_REACH = { tank: 180 };
const COMBO_LIKES = 1.4; // ...and one that makes a combo with the other melee food held
const DUAL_LIKES = 1.6; // how much more a CPU values a melee food it could dual wield
const DUAL_REACH = 240; // dual wielders go in for the swing from this far
const DUAL_LUNGE_IN = 90; // and swing this far out, letting the lunge carry them in
const CHEF_TRIP = 1100; // how far a CPU will walk to the chef
const ARMOR_TRIP = 500; // how far a CPU will walk for better armor
// Ranged play: a CPU holding thrown food steps out of the way of food flying at it (better CPUs
// notice more often), and stays out of reach of a rival holding melee food instead of trading up close.
const DODGE = { look: 280, miss: 26, time: 0.32, wait: 0.5, notice: 0.85 };
const KITE = 150; // how far past a melee rival's reach (and lunge) a thrower likes to stay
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
/** How much a CPU values a food. skip: the slot it would give up for it (a pair in that slot doesn't count). */
function foodValue(f, w, skip = -1) {
  if (!w) return 0;
  const food = FOODS[w.type], base = isAttackFood(w.type) ? weaponScore(w) : SUPPORT_VALUE * Math.min(1, w.dur);
  // a melee food that pairs with another of the same kind (dual wielding) is worth more
  // ...and so is one that makes a combo with a different melee food already held
  const others = f.slots.filter((s, i) => i !== skip && s && s !== w);
  const pair = food.kind === 'melee' && !food.natural && others.some((s) => s.type === w.type);
  const combo = food.kind === 'melee' && others.some((s) => FOODS[s.type].kind === 'melee' && comboKey(s.type, w.type));
  return base * (food.role === ROLES[f.animal.role]?.prefers ? ROLE_LIKES : 1) * (pair ? DUAL_LIKES : combo ? COMBO_LIKES : 1);
}

/** Is the chef here, with something to upgrade and a spare food to pay with? (CPUs keep one to fight with.) */
function wantsChef(world, f) {
  const p = world.chef.here && f.slots.every(Boolean) && upgradeTarget(f);
  return Boolean(p) && (p.level < MAX_LEVEL || p.dur < p.max * 0.6);
}

/** The slot holding the food this CPU will miss least. */
const cheapestFood = (f) => f.slots.reduce((best, w, i) => (w && (best < 0 || foodValue(f, w) < foodValue(f, f.slots[best])) ? i : best), -1);

const ultReady = (f) => f.ult >= ULT.charge;

/** Food flying at f from a rival, close enough to dodge: which way to step, or null. */
function incoming(world, f) {
  for (const s of world.shots) {
    if (s.phase !== 'out' || s.owner === f.id) continue;
    const owner = world.fighters[s.owner];
    if (!owner || !isFoe(owner, f)) continue;
    const rx = f.x - s.x, ry = f.y - s.y, along = rx * s.dx + ry * s.dy;
    if (along <= 0 || along > DODGE.look) continue;
    const side = rx * s.dy - ry * s.dx; // how far off the shot's line f stands, and on which side
    if (Math.abs(side) > f.r + s.r + DODGE.miss) continue;
    const away = side >= 0 ? 1 : -1;
    return { x: s.dy * away, y: -s.dx * away };
  }
  return null;
}

const idealRange = (food) => (food.kind === 'melee' ? food.range * 0.4 : IDEAL_RANGE[food.kind] ?? clamp(food.range * 0.6, 120, 480));
const SWAP_MARGIN = 1.3; // a ground food must be this much better to swap for it
const STICKY = 0.6; // a new loot goal must be this much nearer than the current one to switch to it

export function createBrain(rng, level) {
  const d = DIFFICULTY[level] || DIFFICULTY.normal;
  return {
    skill: rng.range(...d.skill), reactMul: d.react, sight: d.sight, skillUse: d.skillUse,
    target: -1, react: 0, scan: 0, strafe: rng.sign(), strafeTimer: 0, wanderTimer: 0, wander: null,
    seed: rng.range(0, 9), stuck: 0, unstick: 0, unstickDir: 1, dodge: null, dodgeT: 0, dodgeWait: 0,
  };
}

/** Can f spot t from distance d? (Hidden animals only show up close.) */
function canSpot(world, f, t, d, sight) {
  const reach = t.hidden && !hasStatus(f, 'keen') ? (t.still >= VISION.stillTime ? VISION.stillSight : VISION.hiddenSight) * roleMul(f, 'hiddenSight') : sight;
  return d < reach && lineOfSight(world, f.x, f.y, t.x, t.y);
}

/**
 * Who to fight. Nearest isn't everything: a CPU sticks with its target, hits back at whoever
 * hurt it, picks off the badly hurt, and spreads out instead of everyone ganging up on one
 * animal (often the player, who tends to walk toward fights). Teammates are never targets.
 */
function findTarget(world, f, b) {
  const sight = fightTime(world) < CALM_START.time ? Math.min(b.sight, CALM_START.sight) : b.sight;
  const current = world.fighters[b.target];
  if (b.scan > 0 && current?.alive && isFoe(f, current)) {
    const d = distXY(current.x, current.y, f.x, f.y);
    if (canSpot(world, f, current, d, sight * 1.15)) return [current, d];
  }
  b.scan = TARGET.scanEvery * world.rng.range(0.8, 1.2);
  const crowd = new Map(); // how many CPUs from other teams are already on each animal
  for (const g of world.fighters) {
    if (g !== f && g.alive && g.brain && g.team !== f.team && g.brain.target >= 0) crowd.set(g.brain.target, (crowd.get(g.brain.target) || 0) + 1);
  }
  const revengeOn = world.time - f.lastHitAt < TARGET.revengeTime ? f.lastHitBy : -1;
  let best = null, bestD = Infinity, bestScore = Infinity;
  for (const t of world.fighters) {
    if (!t.alive || t.air || !isFoe(f, t)) continue;
    const d = distXY(t.x, t.y, f.x, f.y);
    if (d > sight * 1.15 || !canSpot(world, f, t, d, sight)) continue;
    const score = d
      * (t.id === b.target ? TARGET.keep : 1)
      * (t.id === revengeOn ? TARGET.revenge : 1)
      * (1 + TARGET.crowd * (crowd.get(t.id) || 0))
      * (1 - TARGET.weak * (1 - t.hp / t.maxHp))
      * (t.downed ? TARGET.downed : 1);
    if (score < bestScore) [best, bestD, bestScore] = [t, d, score];
  }
  return [best, bestD];
}

/** The teammate a CPU keeps up with: the first one still standing (often the player). */
function teamLeader(world, f) {
  return (!f.solo && squadLeader(world, f.team)) || f;
}

/** A rival who just hurt a nearby teammate, so the CPU comes to help. */
function helpCall(world, f) {
  for (const m of world.fighters) {
    if (m === f || !m.alive || m.team !== f.team || world.time - m.lastHitAt > TEAM.helpTime) continue;
    const foe = world.fighters[m.lastHitBy];
    if (foe?.alive && isFoe(f, foe) && distXY(m.x, m.y, f.x, f.y) < TEAM.helpRange) return foe;
  }
  return null;
}

const weakestSlot = (f) => f.slots.reduce((w, s, i) => (foodValue(f, s) < foodValue(f, f.slots[w]) ? i : w), 0);
/** Would this CPU swap its weakest food for w? (Walking to loot and picking it up use the same test, so they agree.) */
function worthSwap(f, w) {
  if (hasFreeSlot(f)) return true;
  const i = weakestSlot(f);
  return foodValue(f, w, i) > foodValue(f, f.slots[i]) * SWAP_MARGIN;
}

/** Melee when close (tanks reach for it sooner), otherwise the best ranged food. */
function pickSlot(f, target, d) {
  const held = f.slots.map((w, i) => ({ i, w, s: foodValue(f, w) })).filter((x) => isFightingFood(x.w)).sort((a, b) => b.s - a.s);
  if (!held.length) return -1;
  if (!target) return held[0].i;
  const melee = held.find((x) => FOODS[x.w.type].kind === 'melee');
  if (melee && d < (isDualWield(f) ? DUAL_REACH : MELEE_REACH[f.animal.role] ?? 110)) return melee.i;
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
  // once it heads in from the ring's edge it keeps going till it's well inside, so it doesn't dither on the line
  const toRing = isOutside(ring, f.x, f.y, 30) || (f.brain.toRing && isOutside(ring, f.x, f.y, 140));
  f.brain.toRing = toRing;
  if (toRing || leaving) return n;
  if (target && d < 260) return null;
  const hurt = downedMate(world, f);
  if (hurt && (!target || d > 350)) return hurt; // go pick up a teammate
  const recovery = recoveryGoal(world, f);
  if (recovery && (!target || d > 450)) return recovery; // a fallen teammate's card, or a kitchen to cook them back
  const leader = teamLeader(world, f), apart = distXY(leader.x, leader.y, f.x, f.y);
  if (leader !== f && apart > TEAM.rejoin) return leader; // fell far behind the team
  if (!target) {
    const foe = helpCall(world, f);
    if (foe) return foe;
  }
  // no running out into the ants for loot, or back to loot it found no way to reach
  const safe = (l) => !isOutside(ring, l.x, l.y, 40) && !gaveUpOn(world, f.brain, l.x, l.y);
  const wantWeapon = (l) => safe(l) && worthSwap(f, l.weapon), wantArmor = (l) => safe(l) && wantsArmor(f, l.piece);
  // keeps heading for the loot it picked unless another is much nearer, so it doesn't flip between two and get nowhere
  // (even a little past the search range: a walk round a wall can lead away from it for a while)
  const stick = (kind, range, test) => {
    const item = nearestLoot(world, f, kind, range, test), old = f.brain.lootGoal;
    if (!old || old === item || old.kind !== kind || !world.loot.includes(old) || !test(old)) return item;
    const dOld = distXY(old.x, old.y, f.x, f.y);
    if (!item) return dOld < range * 1.4 ? old : null;
    return dOld * STICKY < distXY(item.x, item.y, f.x, f.y) + 80 ? old : item;
  };
  const better = stick('weapon', 550, wantWeapon);
  const armor = stick('armor', ARMOR_TRIP, wantArmor);
  const chef = wantsChef(world, f) && distXY(f.x, f.y, world.chef.x, world.chef.y) < CHEF_TRIP ? world.chef : null;
  const ping = !target && teamPing(world, f);
  const crate = nearestAirdrop(world, f);
  const goal = armor || chef || better || crate || (ping && ping.kind !== 'enemy' ? ping : null) || stick('box', 320, safe) || (leader !== f && apart > TEAM.follow ? leader : null);
  f.brain.lootGoal = goal && world.loot.includes(goal) ? goal : null;
  return goal;
}

/** A fallen teammate's lunch card to fetch, or (carrying cards) the nearest kitchen still working. */
function recoveryGoal(world, f) {
  const nearest = (list) => list.reduce((best, p) => (!best || distXY(p.x, p.y, f.x, f.y) < distXY(best.x, best.y, f.x, f.y) ? p : best), null);
  if (f.cards.length) return nearest(world.kitchens.filter((k) => !k.used && !isOutside(world.ring, k.x, k.y, 40)));
  const card = nearest(world.cards.filter((c) => c.team === f.team));
  return card && distXY(card.x, card.y, f.x, f.y) < TEAM.cardRange ? card : null;
}

/** The nearest knocked-down teammate worth running to, or null. */
function downedMate(world, f) {
  let best = null;
  for (const m of world.fighters) {
    if (m === f || !m.alive || !m.downed || m.team !== f.team) continue;
    const d = distXY(m.x, m.y, f.x, f.y);
    if (d < TEAM.reviveRange && (!best || d < distXY(best.x, best.y, f.x, f.y))) best = m;
  }
  return best;
}

/** In the air: jump at this CPU's moment (or with its team), then glide to a landing spot. */
function thinkAir(world, f) {
  const b = f.brain, intent = blankIntent(f.angle, f.aimDist), leader = teamLeader(world, f), spot = landingSpot(world, f.team);
  // the leader jumps when the balloon passes closest to the landing spot; the rest jump with the leader
  if (f.air.phase === 'ride') {
    intent.dash = leader === f ? Boolean(spot) && dropProgress(world.drop) >= spot.jumpAt : leader.air?.phase !== 'ride';
    return intent;
  }
  // teammates land around the landing spot (or around the leader if there isn't one); a leader heads for the spot itself
  const around = (p) => ({ x: p.x + Math.cos(f.id * 2.4) * 170, y: p.y + Math.sin(f.id * 2.4) * 170 });
  const to = leader === f ? spot || ownSpot(world, f) : around(spot || leader);
  if (distXY(to.x, to.y, f.x, f.y) > 20) [intent.mx, intent.my] = unit(to.x - f.x, to.y - f.y);
  return intent;
}

/** A CPU with no landing spot picks one a glide away from where it jumped. */
function ownSpot(world, f) {
  const b = f.brain;
  if (!b.landAt) {
    // pick a spot a glide away from the route, inside the field
    const reach = (f.air.z / DROP.fall) * f.animal.speed * FIGHTER.speedScale * DROP.glideSpeed * 0.8, a = world.rng.angle(), q = world.rng.range(0, reach);
    b.landAt = { x: clamp(f.x + Math.cos(a) * q, 200, world.size - 200), y: clamp(f.y + Math.sin(a) * q, 200, world.size - 200) };
  }
  return b.landAt;
}

/** Knocked down: crawl toward the nearest teammate still standing. */
function thinkDowned(world, f) {
  const intent = blankIntent(f.angle, f.aimDist);
  let best = null;
  for (const m of world.fighters) if (m !== f && m.alive && !m.downed && m.team === f.team && (!best || distXY(m.x, m.y, f.x, f.y) < distXY(best.x, best.y, f.x, f.y))) best = m;
  if (best && distXY(best.x, best.y, f.x, f.y) > REVIVE.reach * 0.6) [intent.mx, intent.my] = unit(best.x - f.x, best.y - f.y);
  return intent;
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
  const ux = (t.x - f.x) / (d || 1), uy = (t.y - f.y) / (d || 1), dual = food.kind === 'melee' && isDualWield(f);
  // throwers dodge: step off the line of food coming at them, then carry on
  if (food.kind !== 'melee' && b.dodgeWait <= 0) {
    const step = incoming(world, f);
    if (step) {
      b.dodgeWait = DODGE.wait;
      if (rng.chance(b.skill * DODGE.notice)) [b.dodge, b.dodgeT] = [step, DODGE.time];
    }
  }
  if (b.dodgeT > 0) {
    intent.mx = b.dodge.x;
    intent.my = b.dodge.y;
    return finishAttack(world, f, b, t, d, food, dual, intent);
  }
  if (!hasGoal) {
    const theirs = FOODS[attackType(t)];
    // against a melee rival, a thrower keeps out of swing (and lunge) reach
    const ideal = food.kind !== 'melee' && theirs.kind === 'melee' && !theirs.natural
      ? Math.min(food.range * 0.85, Math.max(idealRange(food), theirs.range + MELEE.lunge + KITE)) : idealRange(food);
    // hit and run: a dual wielder backs off while its after-hit speed burst lasts, then darts in again
    const radial = dual && f.status.speed && f.cooldown > 0.05 ? -1 : d > ideal + 40 ? 1 : d < ideal - 50 ? -0.8 : 0;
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
  finishAttack(world, f, b, t, d, food, dual, intent);
}

/** Whether to attack, dash, or use the skill or ultimate at this rival. */
function finishAttack(world, f, b, t, d, food, dual, intent) {
  const { rng } = world;
  intent.fire = b.react <= 0 && isAttackFood(attackType(f)) && d < (food.kind === 'melee' ? food.range + t.r + (dual ? DUAL_LUNGE_IN : 0) : food.range * 0.92);
  intent.dash = (f.flash > 0.06 && rng.chance(0.05)) || (food.kind === 'melee' && d > 120 && d < 260 && rng.chance(0.03));
  intent.skill = SKILLS[f.animal.skill].botWants(world, f, t, d) && rng.chance(b.skillUse * 0.1);
  intent.ult = ultReady(f) && ULTS[f.animal.ult].botWants(world, f, t, d) && rng.chance(b.skillUse * 0.1);
}

function wanderTo(world, f, b) {
  const leader = teamLeader(world, f);
  if (leader !== f && leader.brain?.wander) return leader.brain.wander; // the team roams together
  const n = world.ring.next;
  const stuckOn = b.wander && gaveUpOn(world, b, b.wander.x, b.wander.y);
  if (!b.wander || b.wanderTimer <= 0 || stuckOn || distXY(f.x, f.y, b.wander.x, b.wander.y) < 50) {
    b.wanderTimer = world.rng.range(2, 5);
    const a = world.rng.angle();
    if (world.ring.phase < CALM_START.roamPhases) { // early on: explore round where it is, staying inside the next circle
      const q = world.rng.range(200, CALM_START.roam), x = f.x + Math.cos(a) * q, y = f.y + Math.sin(a) * q;
      b.wander = isOutside(n, x, y, 80) || !insideMap(world, x, y, 60) ? { x: (f.x + n.x) / 2, y: (f.y + n.y) / 2 } : { x, y };
    } else {
      const q = world.rng.range(0, n.r * 0.75);
      b.wander = { x: n.x + Math.cos(a) * q, y: n.y + Math.sin(a) * q };
    }
  }
  return b.wander;
}

export function think(world, f, dt) {
  if (f.air) return thinkAir(world, f);
  if (f.downed) return thinkDowned(world, f);
  const b = f.brain, intent = blankIntent(f.angle, f.aimDist);
  b.strafeTimer -= dt;
  b.wanderTimer -= dt;
  b.unstick -= dt;
  b.react -= dt;
  b.scan -= dt;
  b.dodgeWait -= dt;
  b.dodgeT -= dt;

  const [target, d] = findTarget(world, f, b);
  if (!target) b.target = -1;
  // call out a newly spotted rival to the team, now and then
  b.pingWait = (b.pingWait ?? 0) - dt;
  if (target && target.id !== b.pinged && b.pingWait <= 0 && world.teams !== world.fighters.length) {
    [b.pinged, b.pingWait] = [target.id, TEAM.pingEvery];
    [intent.ping, intent.pingX, intent.pingY] = [true, target.x, target.y];
  }
  // cooking a teammate back, or picking up their card: stand still and grab
  if (f.recalling || ((cardInReach(world, f) || (f.cards.length && kitchenInReach(world, f))) && (!target || d > 300))) {
    intent.grab = !f.recalling;
    intent.slot = -1;
    return intent;
  }
  // reviving: stand by the downed teammate until they're up
  if (f.reviving >= 0 || (reviveTarget(world, f) && (!target || d > 300))) {
    intent.grab = f.reviving < 0;
    intent.slot = -1;
    return intent;
  }
  intent.slot = pickSlot(f, target, d);

  const snack = snackSlot(f, target, d);
  if (snack >= 0) [intent.slot, intent.eat] = [snack, true];

  const ground = !target && !hasFreeSlot(f) && reachableWeapon(world, f);
  if (ground && worthSwap(f, ground.weapon)) {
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
  // a wall between the bot and where it's going (or the rival it's chasing): find the way round, out through a doorway
  const chase = !dest && target && (b.needPath || b.path || wallBetween(world, f.x, f.y, target.x, target.y)) ? target : null;
  const way = dest || chase ? steerToward(world, f, b, dest || chase, dt) : null;
  if (way) {
    [intent.mx, intent.my] = unit(way.x - f.x, way.y - f.y);
    if (!target) intent.angle = Math.atan2(intent.my, intent.mx);
  }
  [intent.mx, intent.my] = unit(intent.mx, intent.my);
  if (b.unstick > 0 && !b.path) [intent.mx, intent.my] = [-intent.my * b.unstickDir, intent.mx * b.unstickDir];
  return intent;
}

/** Notices when a bot is pushing into a wall and makes it sidestep for a moment. */
export function trackStuck(b, { moved, expected }, dt, rng) {
  if (expected > 0 && moved < expected * 0.35) {
    b.stuck += dt;
    if (b.stuck > 0.35) {
      b.unstick = 0.6;
      b.unstickDir = rng.sign();
      b.needPath = true; // and plan a way round next time it thinks
      b.stuck = 0;
    }
  } else b.stuck = 0;
}
