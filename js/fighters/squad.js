/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Who leads a team, who has gone off alone, and where the team means to land.
// world.squads[team] = { leader, spot, plan }:
//   leader: the id of the animal the team follows (on the way down and on the ground);
//   spot: a landing spot someone pinged from the balloon, or null;
//   plan: the CPU team's own landing spot { x, y, jumpAt } from the drop plan.
// An animal with f.solo set has split off: nobody follows it and it can't lead until it rejoins.
import { emit } from '../core/events.js';
import { clamp } from '../shared/math.js';

const follows = (m, team) => m && m.alive && m.team === team && !m.solo;

/** The animal team `team` follows right now: its chosen leader, else the first member still with the team. Null if everyone went solo. */
export function squadLeader(world, team) {
  const s = world.squads?.[team], chosen = s && world.fighters[s.leader];
  if (follows(chosen, team)) return chosen;
  return world.fighters.find((m) => follows(m, team)) || null;
}

/** The squad's landing spot: a pinged one, or the plan. */
export const landingSpot = (world, team) => world.squads?.[team]?.spot || world.squads?.[team]?.plan || null;

/** How far along the balloon's route to jump to glide to (x, y): the closest point of the route. */
export function jumpPoint(drop, x, y) {
  const vx = drop.bx - drop.ax, vy = drop.by - drop.ay, len2 = vx * vx + vy * vy || 1;
  return clamp(((x - drop.ax) * vx + (y - drop.ay) * vy) / len2, (drop.enter ?? 0) + 0.01, (drop.exit ?? 1) - 0.01);
}

/** A ping from the balloon or the sky: the squad will land there. */
export function setLandingSpot(world, f, x, y) {
  const s = world.squads?.[f.team];
  if (!s || f.solo || !world.drop || world.drop.done) return false;
  s.spot = { x: clamp(x, 0, world.size), y: clamp(y, 0, world.size), by: f.id };
  s.spot.jumpAt = jumpPoint(world.drop, s.spot.x, s.spot.y);
  emit(world, 'landingSpot', { id: f.id, team: f.team, x: s.spot.x, y: s.spot.y });
  return true;
}

/** Hands the lead to the next teammate (in turn, coming back round to f). Someone who went solo rejoins and takes the lead. */
export function passLead(world, f) {
  const s = world.squads?.[f.team];
  if (!s) return false;
  const members = world.fighters.filter((m) => follows(m, f.team) || m === f);
  if (members.length < 2) return false;
  const now = squadLeader(world, f.team);
  const next = f.solo || !now ? f : members[(members.indexOf(now) + 1) % members.length];
  if (f.solo) setSolo(world, f, false);
  s.leader = next.id;
  emit(world, 'lead', { id: next.id, team: f.team, by: f.id });
  return true;
}

/** Splits off from the team (or rejoins it). A leader who leaves hands the lead on. */
export function setSolo(world, f, solo) {
  const s = world.squads?.[f.team];
  if (!s || f.solo === solo || !hasSquad(world, f)) return false;
  const wasLeader = squadLeader(world, f.team) === f;
  f.solo = solo;
  if (solo && wasLeader) s.leader = squadLeader(world, f.team)?.id ?? f.id;
  if (solo && s.spot?.by === f.id) s.spot = null; // the team goes back to its own plan
  emit(world, 'solo', { id: f.id, team: f.team, solo });
  return true;
}

/** Does f's team have anyone else to team up with? */
export const hasSquad = (world, f) => world.fighters.some((m) => m !== f && m.alive && m.team === f.team);
