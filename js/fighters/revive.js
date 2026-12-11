/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Knocked down, not out (team modes only). An animal whose health runs out while a teammate is
// still standing goes down instead: it can only crawl, slowly bleeds out, and rivals can finish
// it off. A teammate who stands next to it and presses grab (E) revives it after a few seconds,
// as long as they stay close and don't attack. When nobody on a team is left standing, everyone
// still down on it is out.
import { REVIVE } from '../core/config.js';
import { emit } from '../core/events.js';
import { distXY } from '../shared/math.js';

const isTeamMatch = (world) => world.teams !== world.fighters.length;

/** Standing: alive and not knocked down. */
export const isUp = (f) => f.alive && !f.downed;

/** Is anyone else on f's team still standing? */
export const teamStanding = (world, f) => world.fighters.some((m) => m !== f && m.team === f.team && isUp(m));

/** Should a fighter whose health just ran out go down rather than out? */
export const shouldGoDown = (world, f) => isTeamMatch(world) && !f.downed && teamStanding(world, f);

export function knockDown(world, f, src, cause) {
  f.hp = 0;
  f.downed = { hp: REVIVE.downHp, by: src ? src.id : -1, cause: cause || '', revive: 0 };
  f.eating = null;
  f.motion = null;
  emit(world, 'down', { id: f.id, x: f.x, y: f.y, by: f.downed.by, cause: f.downed.cause });
}

/** The downed teammate f could start reviving, or null. */
export function reviveTarget(world, f) {
  if (!isUp(f)) return null;
  return world.fighters.find((m) => m !== f && m.alive && m.downed && m.team === f.team && distXY(m.x, m.y, f.x, f.y) < REVIVE.reach) || null;
}

/** Starts reviving a downed teammate in reach. Returns true if it started. */
export function startRevive(world, f) {
  const t = reviveTarget(world, f);
  if (!t) return false;
  f.reviving = t.id;
  emit(world, 'reviveStart', { id: f.id, target: t.id, x: t.x, y: t.y });
  return true;
}

/**
 * One step of a reviver's work. Stops if either one moved apart, the reviver attacked or went
 * down, or the downed one is gone. Returns the revived fighter when it's done.
 */
export function updateRevive(world, f, attacked, dt) {
  const t = world.fighters[f.reviving];
  if (!t?.alive || !t.downed || !isUp(f) || attacked || distXY(t.x, t.y, f.x, f.y) > REVIVE.reach * 1.3) {
    f.reviving = -1;
    return null;
  }
  t.downed.revive += dt;
  if (t.downed.revive < REVIVE.time) return null;
  t.downed = null;
  t.hp = Math.round(t.maxHp * REVIVE.hp);
  f.reviving = -1;
  emit(world, 'revived', { id: t.id, by: f.id, x: t.x, y: t.y });
  return t;
}
