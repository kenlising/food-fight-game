/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Bringing knocked-out teammates back (team modes only). An animal that's knocked out drops its
// lunch card. A teammate who picks it up (grab, E) and carries it to a Recovery Kitchen can
// cook them back: stand at the kitchen and grab, then stay close for a few seconds. Everyone
// whose card you carry glides back in beside the kitchen with half their health and a dinner
// roll. Each kitchen works once, and a card left on the ground goes stale after a while.
import { RECOVER, MAP_SIZE } from '../core/config.js';
import { emit } from '../core/events.js';
import { distXY } from '../shared/math.js';
import { freeSpot } from './map.js';
import { START_FOOD } from '../items/foods.js';
import { createWeapon } from '../items/inventory.js';

export const isTeamMatch = (world) => world.teams !== world.fighters.length;

/** Kitchens spread over a team match's field (more on bigger fields). map: the generated field. */
export function placeKitchens(rng, map, teamMatch) {
  if (!teamMatch) return [];
  const count = Math.max(2, Math.round(RECOVER.kitchens * (map.size / MAP_SIZE))), out = [];
  for (let i = 0; i < count; i++) {
    const probe = { ...map, reserved: out.map((k) => ({ x: k.x, y: k.y, c: map.size / (count + 1) })) };
    const spot = freeSpot(rng, probe, 50, 30);
    if (spot) out.push({ id: i, x: spot.x, y: spot.y, used: false });
  }
  return out;
}

/** A knocked-out animal on a team that's still in the game drops its card. */
export function dropCard(world, f) {
  if (!isTeamMatch(world) || !world.fighters.some((m) => m.alive && m.team === f.team)) return null;
  const card = { id: world.nextId++, of: f.id, team: f.team, x: f.x, y: f.y, life: RECOVER.cardLife };
  world.cards.push(card);
  return card;
}

/** A card f's team could pick up within reach, or null. */
export const cardInReach = (world, f) =>
  world.cards.find((c) => c.team === f.team && distXY(c.x, c.y, f.x, f.y) < RECOVER.reach) || null;

/** An unused kitchen within reach of f, or null. */
export const kitchenInReach = (world, f) =>
  world.kitchens.find((k) => !k.used && distXY(k.x, k.y, f.x, f.y) < RECOVER.reach + 20) || null;

/** Picks up every card in reach. Returns true if it got any. */
export function pickUpCards(world, f) {
  const mine = world.cards.filter((c) => c.team === f.team && distXY(c.x, c.y, f.x, f.y) < RECOVER.reach);
  if (!mine.length) return false;
  for (const c of mine) {
    f.cards.push({ of: c.of, life: c.life });
    world.cards.splice(world.cards.indexOf(c), 1);
    emit(world, 'cardTaken', { id: f.id, of: c.of, team: f.team, x: c.x, y: c.y });
  }
  return true;
}

/** Starts cooking teammates back at a kitchen in reach, if f carries any cards. */
export function startRecall(world, f) {
  const k = f.cards.length && kitchenInReach(world, f);
  if (!k) return false;
  f.recalling = { kitchen: k.id, t: 0 };
  emit(world, 'recallStart', { id: f.id, x: k.x, y: k.y });
  return true;
}

/** One step at the kitchen. Stops if f walks off, attacks or goes down. Returns who came back. */
export function updateRecall(world, f, attacked, dt) {
  const k = world.kitchens[f.recalling.kitchen];
  if (!k || k.used || !f.alive || f.downed || attacked || distXY(k.x, k.y, f.x, f.y) > RECOVER.reach * 1.6) {
    f.recalling = null;
    return [];
  }
  f.recalling.t += dt;
  if (f.recalling.t < RECOVER.time) return [];
  k.used = true;
  f.recalling = null;
  const back = f.cards.map((c, i) => bringBack(world, world.fighters[c.of], k, i)).filter(Boolean);
  f.cards = [];
  return back;
}

/** Puts a knocked-out animal back in the game, gliding down beside the kitchen. */
function bringBack(world, t, k, i) {
  if (!t || t.alive) return null;
  const a = (i / 5) * Math.PI * 2;
  Object.assign(t, {
    alive: true, hp: Math.round(t.maxHp * RECOVER.hp), downed: null, reviving: -1, recalling: null, place: 0, status: {}, motion: null, eating: null,
    slots: [createWeapon(START_FOOD), null], active: 0, cooldown: 0, kx: 0, ky: 0,
    x: k.x + Math.cos(a) * 70, y: k.y + Math.sin(a) * 70, air: { phase: 'glide', z: RECOVER.height },
  });
  world.aliveCount++;
  emit(world, 'recalled', { id: t.id, team: t.team, x: k.x, y: k.y });
  return t;
}

/** Cards go stale; a carrier who's knocked out drops what they carry (see dropCarried). */
export function updateCards(world, dt) {
  for (const c of world.cards) c.life -= dt;
  for (const f of world.fighters) for (const c of f.cards) c.life -= dt;
  world.cards = world.cards.filter((c) => c.life > 0);
  for (const f of world.fighters) f.cards = f.cards.filter((c) => c.life > 0);
}

/** A carrier who's knocked out drops the cards they carried where they fell. */
export function dropCarried(world, f) {
  for (const c of f.cards) world.cards.push({ id: world.nextId++, of: c.of, team: f.team, x: f.x, y: f.y, life: c.life });
  f.cards = [];
}
