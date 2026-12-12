/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Attacking, flying food, damage and knockouts.
import { FIGHTER, RING, ULT, MELEE, DUAL } from '../core/config.js';
import { pushOutOfSolids, lineOfSight } from '../world/map.js';
import { emit } from '../core/events.js';
import { angleDiff, clamp, distXY, removeWhere, circleHitsRect, unit } from '../shared/math.js';
import { FOODS, PAW } from '../items/foods.js';
import { weaponPower } from '../items/quality.js';
import { activeWeapon, autoSelect, wear, isDualWield } from '../items/inventory.js';
import { addWeaponLoot, addArmorLoot } from '../items/loot.js';
import { absorbWithArmor, armorPieces, emptyArmor } from '../items/armor.js';
import { isOutside, stormDps } from '../world/ring.js';
import { addHazard } from '../world/hazards.js';
import { isBusy, isFoe, knock, chargeUlt } from './fighter.js';
import { applyStatus, statMul, absorbWithShield } from './status.js';
import { roleMul } from './roles.js';
import { isUp, knockDown, shouldGoDown } from './revive.js';
import { dropCard, dropCarried } from '../world/recovery.js';
import { groundAt, highGround } from '../world/terrain.js';
import { TERRAIN } from '../core/config.js';

const BOOMERANG_MAX_TRIP = 3.5; // gives up returning after this many ranges of travel
const BURN_TICK = 0.5; // burning hurts this often
const PUSH = 160; // default knockback from a thrown hit
// What a fortune cookie can give: [effect, seconds, value].
const FORTUNES = [['speed', 6], ['power', 6], ['rapid', 6], ['shield', 8, 30], ['regen', 5, 6], ['invisible', 4]];

export const fighterById = (world, id) => world.fighters[id] || null;

export function attack(world, f) {
  if (f.cooldown > 0 || f.eating || isBusy(f)) return false;
  autoSelect(f);
  const weapon = activeWeapon(f), type = weapon ? weapon.type : PAW, food = FOODS[type];
  const dual = food.kind === 'melee' && isDualWield(f); // two of the same melee food: quicker, harder swings
  const power = (weapon ? weaponPower(weapon) : 1) * statMul(f, 'damage') * roleMul(f, `${food.role}Damage`) * (dual ? DUAL.damage : 1);
  f.cooldown = food.cooldown * statMul(f, 'cooldown') * roleMul(f, `${food.role}Cooldown`) * (dual ? DUAL.cooldown : 1);
  if (food.kind === 'drink') sip(world, f, type, food);
  else if (food.kind === 'trap') dropTrap(world, f, type, food);
  else {
    f.reveal = FIGHTER.revealTime;
    if (food.kind === 'melee') swing(world, f, type, food, power, dual);
    else launch(world, f, type, food, power);
  }
  // dual wielding swings each paw in turn, so both foods wear down evenly
  if (dual) f.hand = 1 - (f.hand || 0);
  if (weapon) wear(world, f, dual ? f.hand : f.active, food.role === 'support' ? roleMul(f, 'supportWear') : 1);
  return true;
}

function sip(world, f, type, food) {
  const [name, time, value = 0] = food.drink === 'fortune' ? world.rng.pick(FORTUNES) : food.drink;
  applyStatus(f, name, time * roleMul(f, 'supportTime'), value);
  emit(world, 'drink', { id: f.id, x: f.x, y: f.y, food: type, status: name });
}

/** Drops the trap just behind the fighter, so they don't step on their own. */
function dropTrap(world, f, type, food) {
  const back = f.r + 18;
  addHazard(world, food.trap, f.x - Math.cos(f.angle) * back, f.y - Math.sin(f.angle) * back, f.id, roleMul(f, 'supportTime'));
  emit(world, 'trap', { id: f.id, x: f.x, y: f.y, food: type });
}

/** A melee food lunges at a rival just out of reach: the nearest one in front, within the lunge. */
function lunge(world, f, food, extra = 0) {
  let best = null, bestD = Infinity;
  for (const t of world.fighters) {
    if (!isFoe(f, t) || !canBeHit(t) || t.hidden) continue;
    const d = distXY(t.x, t.y, f.x, f.y) - t.r;
    if (d <= food.range * 0.8 || d > food.range + MELEE.lunge + extra || d >= bestD) continue;
    if (Math.abs(angleDiff(Math.atan2(t.y - f.y, t.x - f.x), f.angle)) > food.arc + MELEE.lungeArc || !lineOfSight(world, f.x, f.y, t.x, t.y)) continue;
    [best, bestD] = [t, d];
  }
  if (!best) return;
  const from = { x: f.x, y: f.y }, step = bestD - food.range * 0.6, a = Math.atan2(best.y - f.y, best.x - f.x);
  f.angle = a;
  f.x += Math.cos(a) * step;
  f.y += Math.sin(a) * step;
  pushOutOfSolids(world, f);
  emit(world, 'lunge', { id: f.id, x: from.x, y: from.y, tx: f.x, ty: f.y });
}

/** A swing knocks rivals' flying food back at them. */
function deflect(world, f, food) {
  for (const s of world.shots) {
    const kind = FOODS[s.food].kind, owner = world.fighters[s.owner];
    if (!isFoe(f, owner) || kind === 'lob' || s.stuckTo >= 0 || s.landed) continue;
    const d = distXY(s.x, s.y, f.x, f.y);
    if (d > food.range + s.r + 10 || Math.abs(angleDiff(Math.atan2(s.y - f.y, s.x - f.x), f.angle)) > food.arc + 0.3) continue;
    const back = owner?.alive ? Math.atan2(owner.y - s.y, owner.x - s.x) : f.angle;
    const z0 = groundAt(world, s.x, s.y) + TERRAIN.eye, far = owner?.alive ? Math.max(60, distXY(owner.x, owner.y, s.x, s.y)) : 300;
    const zEnd = owner?.alive ? groundAt(world, owner.x, owner.y) + TERRAIN.eye * 0.7 : z0;
    Object.assign(s, { owner: f.id, dx: Math.cos(back), dy: Math.sin(back), travelled: 0, hit: [], phase: 'out', z0, climb: (zEnd - z0) / far });
    emit(world, 'deflect', { id: f.id, x: s.x, y: s.y, food: s.food });
  }
}

function swing(world, f, type, food, power, dual = false) {
  f.swing = FIGHTER.swingTime;
  const sneaky = f.hidden; // swinging out of hiding counts as a backstab
  if (!food.natural) lunge(world, f, food, dual ? DUAL.lunge : 0);
  if (MELEE.deflect && !food.natural) deflect(world, f, food);
  emit(world, 'swing', { id: f.id, x: f.x, y: f.y, angle: f.angle, range: food.range, food: type, dual });
  let landed = false;
  for (const t of world.fighters) {
    if (!isFoe(f, t) || !canBeHit(t)) continue;
    const dx = t.x - f.x, dy = t.y - f.y, d = Math.hypot(dx, dy) || 1;
    if (d > food.range + t.r || Math.abs(angleDiff(Math.atan2(dy, dx), f.angle)) > food.arc) continue;
    // dual wielders backstab: extra damage from behind the rival, or out of hiding
    const back = dual && (sneaky || Math.abs(angleDiff(Math.atan2(dy, dx), t.angle)) < DUAL.backArc);
    if (back) emit(world, 'backstab', { id: f.id, target: t.id, x: t.x, y: t.y });
    hurt(world, t, food.damage * power * highGround(world, f, t) * (back ? DUAL.backstab : 1), f, food.name);
    landed = true;
    // A pull (negative knockback) stops short of the attacker instead of flinging past.
    const force = food.knockback < 0 ? Math.max(food.knockback, -(d - f.r - t.r) * FIGHTER.knockDecay) : food.knockback;
    knock(t, dx / d, dy / d, force);
    if (food.stun) applyStatus(t, 'stun', food.stun, 0, f.id);
  }
  // hit and run: a dual wielder who lands a hit gets a burst of speed to slip away
  if (dual && landed) applyStatus(f, 'speed', DUAL.dashAfterHit);
}

/** Throws one shot, or a fan of pellets spread evenly around the aim. */
function launch(world, f, type, food, power) {
  const n = food.pellets || 1, jitter = food.jitter ?? 0.03;
  // a thrown food flies on a straight line from the thrower's shoulder to where they aim, so a hill in between stops it
  const z0 = groundAt(world, f.x, f.y) + TERRAIN.eye, reach = Math.max(60, f.aimDist);
  const zAim = groundAt(world, f.x + Math.cos(f.angle) * reach, f.y + Math.sin(f.angle) * reach) + TERRAIN.eye * 0.7;
  for (let i = 0; i < n; i++) {
    const fan = n > 1 ? (i / (n - 1) - 0.5) * food.spread : 0, a = f.angle + fan + world.rng.range(-jitter, jitter);
    world.shots.push({ z0, climb: (zAim - z0) / reach,
      x: f.x + Math.cos(a) * f.r, y: f.y + Math.sin(a) * f.r, dx: Math.cos(a), dy: Math.sin(a),
      speed: food.speed * 60, travelled: 0, power, owner: f.id, food: type, r: food.radius,
      maxDist: food.kind === 'lob' ? clamp(f.aimDist, 80, food.range) : food.range,
      phase: 'out', hit: [], fuse: food.fuse || 0, stuckTo: -1, landed: false, ox: 0, oy: 0,
    });
  }
  emit(world, 'throw', { id: f.id, x: f.x, y: f.y, food: type });
}

/** Puts a food's on-hit effect (burn, brain freeze) on whoever it hit. */
function onHit(t, food, src) {
  if (!food.onHit) return;
  const [name, time, value = 0] = food.onHit;
  applyStatus(t, name, time, value, src ? src.id : -1);
}

const canBeHit = (t) => t.alive && !t.air && t.motion?.kind !== 'leap';

/** pierce skips armor (the ants bite through it). */
export function hurt(world, t, amount, src, cause, pierce = false) {
  if (!t.alive || (src && src !== t && !isFoe(src, t))) return; // no hurting teammates
  if (src && src !== t) [t.lastHitBy, t.lastHitAt] = [src.id, world.time];
  if (t.downed) { // a downed animal has only its bleed-out pool left, and armor doesn't help
    t.downed.hp -= amount;
    t.flash = FIGHTER.flashTime;
    emit(world, 'hit', { id: t.id, x: t.x, y: t.y, amount, by: src ? src.id : -1 });
    if (t.downed.hp <= 0) knockOut(world, t, src, cause);
    return;
  }
  const armored = pierce ? amount : absorbWithArmor(world, t, amount), dmg = absorbWithShield(t, armored);
  if (dmg < armored) emit(world, 'block', { id: t.id, x: t.x, y: t.y });
  if (dmg <= 0) return;
  t.hp -= dmg;
  chargeUlt(t, dmg * ULT.perDamageTaken);
  if (src && src !== t) chargeUlt(src, dmg * ULT.perDamageDealt);
  t.flash = FIGHTER.flashTime;
  emit(world, 'hit', { id: t.id, x: t.x, y: t.y, amount: dmg, by: src ? src.id : -1 });
  if (t.hp <= 0) {
    if (shouldGoDown(world, t)) knockDown(world, t, src, cause);
    else knockOut(world, t, src, cause);
  }
}

export function knockOut(world, t, src, cause) {
  if (!t.alive) return;
  t.alive = false;
  t.downed = null;
  t.reviving = -1;
  t.recalling = null;
  t.hp = 0;
  dropCarried(world, t);
  t.koBy = src ? src.id : -1;
  t.koCause = cause || '';
  t.slots.forEach((w, i) => w && addWeaponLoot(world, w, t.x + (i ? 24 : -24), t.y));
  t.slots = t.slots.map(() => null);
  armorPieces(t).forEach((p, i) => addArmorLoot(world, p, t.x + (i - 1) * 30, t.y + 26));
  t.armor = emptyArmor();
  world.aliveCount--;
  if (src) src.kills++;
  // A team is out when its last animal falls; everyone on it shares the team's place.
  if (!world.fighters.some((m) => m.alive && m.team === t.team)) {
    world.teamsAlive--;
    for (const m of world.fighters) if (m.team === t.team) m.place = world.teamsAlive + 1;
  }
  emit(world, 'ko', { id: t.id, x: t.x, y: t.y, by: t.koBy, cause: t.koCause });
  dropCard(world, t); // teammates can bring them back (team modes)
  // nobody left standing on the team: everyone still down on it is out too
  if (!world.fighters.some((m) => m.team === t.team && isUp(m))) {
    for (const m of world.fighters) if (m.alive && m.downed && m.team === t.team) knockOut(world, m, fighterById(world, m.downed.by), m.downed.cause);
  }
  if (world.teamsAlive <= 1 && !world.over) {
    const winner = world.fighters.find((f) => f.alive);
    world.over = true;
    world.winner = winner ? winner.id : -1;
    world.winnerTeam = winner ? winner.team : -1;
    if (winner) for (const m of world.fighters) if (m.team === winner.team) m.place = 1;
    emit(world, 'win', { id: world.winner, team: world.winnerTeam });
  }
}

/** Area damage with falloff (explosions, belly slams, pounces). */
export function blast(world, src, x, y, radius, damage, force, cause, extra) {
  for (const t of world.fighters) {
    if (t === src || (src && !isFoe(src, t)) || !canBeHit(t)) continue;
    const d = distXY(t.x, t.y, x, y), reach = radius + t.r;
    if (d >= reach) continue;
    hurt(world, t, damage * (1 - (0.5 * d) / reach), src, cause);
    knock(t, (t.x - x) / (d || 1), (t.y - y) / (d || 1), force);
    if (extra) extra(t);
  }
}

// ---- flying food: one mover per kind; each returns true when the shot is finished ----

function advance(s, dt) {
  s.x += s.dx * s.speed * dt;
  s.y += s.dy * s.speed * dt;
  s.travelled += s.speed * dt;
}

const hitsSolid = (world, s) =>
  world.obstacles.some((o) => distXY(o.x, o.y, s.x, s.y) < o.c + s.r) ||
  world.walls.some((w) => !w.fake && circleHitsRect(w, s.x, s.y, s.r));

// a little leeway on every hit, so a throw that grazes an animal counts
/** The height a straight-flying food is at now. */
export const shotHeight = (s) => (s.z0 ?? 0) + (s.climb ?? 0) * s.travelled;
/** Has the food flown into the side of a hill? */
const intoHill = (world, s) => world.terrain && s.z0 !== undefined && groundAt(world, s.x, s.y) > shotHeight(s);

const touching = (world, s, skip = []) =>
  world.fighters.find((t) => isFoe(world.fighters[s.owner], t) && canBeHit(t) && !skip.includes(t.id) && distXY(t.x, t.y, s.x, s.y) < t.r + s.r + MELEE.graze);

function explode(world, s) {
  const food = FOODS[s.food];
  const owner = fighterById(world, s.owner);
  emit(world, 'boom', { x: s.x, y: s.y, r: food.blast, food: s.food });
  blast(world, owner, s.x, s.y, food.blast, food.damage * s.power, food.knockback, food.name);
  if (food.zone) addHazard(world, food.zone, s.x, s.y, s.owner, owner ? roleMul(owner, 'supportTime') : 1);
}

function splat(world, s, color = FOODS[s.food].color) {
  emit(world, 'splat', { x: s.x, y: s.y, food: s.food, color });
  return true;
}

function flyStraight(world, s, dt) {
  advance(s, dt);
  const food = FOODS[s.food];
  const blocked = s.travelled > s.maxDist || hitsSolid(world, s) || intoHill(world, s);
  const target = !blocked && touching(world, s);
  if (!blocked && !target) return false;
  if (food.blast) {
    explode(world, s);
    return true;
  }
  if (target) {
    const owner = fighterById(world, s.owner);
    hurt(world, target, food.damage * s.power * highGround(world, owner, target), owner, food.name);
    knock(target, s.dx, s.dy, food.push ?? PUSH);
    onHit(target, food, owner);
  }
  return splat(world, s);
}

function flyLob(world, s, dt) {
  advance(s, dt);
  if (s.travelled < s.maxDist) return false;
  explode(world, s);
  const { cluster } = FOODS[s.food];
  for (let i = 0; cluster && i < cluster.count; i++) {
    const a = world.rng.angle(), kernel = FOODS.kernel;
    world.shots.push({
      x: s.x, y: s.y, dx: Math.cos(a), dy: Math.sin(a), speed: kernel.speed * 60, travelled: 0,
      maxDist: world.rng.range(30, cluster.spread), power: s.power, owner: s.owner, food: 'kernel', r: kernel.radius,
      phase: 'out', hit: [], fuse: 0, stuckTo: -1, landed: false, ox: 0, oy: 0,
    });
  }
  return true;
}

function flyBoomerang(world, s, dt) {
  const owner = fighterById(world, s.owner), food = FOODS[s.food];
  if (s.phase === 'back') {
    if (!owner?.alive || s.travelled > s.maxDist * BOOMERANG_MAX_TRIP) return splat(world, s);
    [s.dx, s.dy] = unit(owner.x - s.x, owner.y - s.y);
  }
  advance(s, dt);
  if (s.phase === 'out' && (s.travelled >= s.maxDist || hitsSolid(world, s))) {
    s.phase = 'back';
    s.hit = [];
  }
  if (s.phase === 'back' && owner && distXY(owner.x, owner.y, s.x, s.y) < owner.r + s.r) {
    emit(world, 'catch', { id: owner.id, x: owner.x, y: owner.y });
    return true;
  }
  const t = touching(world, s, s.hit);
  if (t) {
    s.hit.push(t.id);
    hurt(world, t, food.damage * s.power, owner, food.name);
    knock(t, s.dx, s.dy, 200);
  }
  return false;
}

function flySticky(world, s, dt) {
  s.fuse -= dt;
  const host = s.stuckTo >= 0 ? world.fighters[s.stuckTo] : null;
  if (host?.alive) {
    s.x = host.x + s.ox;
    s.y = host.y + s.oy;
  } else if (!s.landed && s.stuckTo < 0) {
    advance(s, dt);
    const t = touching(world, s);
    if (t) {
      Object.assign(s, { stuckTo: t.id, ox: (s.x - t.x) * 0.6, oy: (s.y - t.y) * 0.6 });
      emit(world, 'stick', { id: t.id, x: s.x, y: s.y });
    } else if (s.travelled > s.maxDist || hitsSolid(world, s) || intoHill(world, s)) s.landed = true;
  }
  if (s.fuse > 0) return false;
  explode(world, s);
  return true;
}

const MOVERS = { throw: flyStraight, lob: flyLob, boomerang: flyBoomerang, sticky: flySticky };

export function updateShots(world, dt) {
  removeWhere(world.shots, (s) => MOVERS[FOODS[s.food].kind](world, s, dt));
}

/** Burning hurts a little every half second; the kill goes to whoever lit them. */
export function applyBurn(world, f, dt) {
  const b = f.status.burn;
  if (!b) {
    f.burnTimer = 0;
    return;
  }
  f.burnTimer += dt;
  if (f.burnTimer < BURN_TICK) return;
  f.burnTimer -= BURN_TICK;
  hurt(world, f, b.value * BURN_TICK, fighterById(world, b.src), FOODS.chili.name);
}

/** The marching ants bite anyone outside the ring, a little every half second (unless a pangolin is feasting on them). */
export function applyStorm(world, f, dt) {
  const feast = f.status.antproof;
  if (feast && isOutside(world.ring, f.x, f.y)) f.hp = Math.min(f.maxHp, f.hp + feast.value * dt);
  if (feast || !isOutside(world.ring, f.x, f.y)) {
    f.stormTimer = 0;
    return;
  }
  f.stormTimer += dt;
  if (f.stormTimer < RING.tick) return;
  f.stormTimer = 0;
  hurt(world, f, stormDps(world.ring) * RING.tick, null, 'ants', true);
}
