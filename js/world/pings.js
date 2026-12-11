/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Pings: quick marks a fighter puts on the field for their team. Ping a rival and it's an
// "enemy" ping that follows them; ping food, armor or a crate and it's a "loot" ping;
// anywhere else means "go here". CPU teammates answer pings, and they ping rivals they spot.
// Only your own team sees your pings.
import { PING } from '../core/config.js';
import { emit } from '../core/events.js';
import { clamp, distXY } from '../shared/math.js';
import { isFoe } from '../fighters/fighter.js';

/** What's at a pinged spot: a visible rival, something to pick up, or just a place. */
function pingKind(world, f, x, y) {
  let foe = null;
  for (const t of world.fighters) {
    if (t.alive && !t.air && !t.hidden && isFoe(f, t) && distXY(t.x, t.y, x, y) < PING.reach && (!foe || distXY(t.x, t.y, x, y) < distXY(foe.x, foe.y, x, y))) foe = t;
  }
  if (foe) return { kind: 'enemy', target: foe.id, x: foe.x, y: foe.y };
  const item = world.loot.find((l) => distXY(l.x, l.y, x, y) < PING.reach * 0.6) || world.airdrops.find((c) => distXY(c.x, c.y, x, y) < PING.reach);
  if (item) return { kind: 'loot', target: -1, x: item.x, y: item.y };
  return { kind: 'go', target: -1, x, y };
}

/** Puts a ping down for f's team. An animal's oldest ping goes when it has too many. */
export function addPing(world, f, x, y) {
  const spot = pingKind(world, f, clamp(x, 0, world.size), clamp(y, 0, world.size));
  const mine = world.pings.filter((p) => p.by === f.id);
  if (mine.length >= PING.max) world.pings.splice(world.pings.indexOf(mine[0]), 1);
  const ping = { id: world.nextId++, by: f.id, team: f.team, ...spot, life: PING.life };
  world.pings.push(ping);
  emit(world, 'ping', { id: f.id, team: f.team, kind: ping.kind, x: ping.x, y: ping.y, target: ping.target });
  return ping;
}

/** Enemy pings follow their target while it's visible; all pings fade out. */
export function updatePings(world, dt) {
  for (const p of world.pings) {
    p.life -= dt;
    const t = world.fighters[p.target];
    if (p.kind !== 'enemy') continue;
    if (!t?.alive) p.life = Math.min(p.life, 1.5);
    else if (!t.hidden) [p.x, p.y] = [t.x, t.y];
  }
  world.pings = world.pings.filter((p) => p.life > 0);
}

/** The newest ping from f's team (not f's own), or null: what a CPU teammate answers. */
export const teamPing = (world, f) => world.pings.findLast((p) => p.team === f.team && p.by !== f.id) || null;
