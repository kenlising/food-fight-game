/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Aim help, in every view: a throw is nudged onto a rival close to where you aim, and leads a
// moving rival so the food meets them where they're going. Only a rival you can really see
// counts (not a teammate, not one hidden in a bush, not one behind a wall or a hill).
import { angleDiff, distXY } from '../shared/math.js';
import { lineOfSight } from '../world/map.js';
import { isFoe } from '../fighters/fighter.js';
import { FOODS } from '../items/foods.js';
import { attackType } from '../items/inventory.js';
import { canSee } from '../render/sight.js';

export const ASSIST = {
  // how far off your aim (radians) a rival can be and still be picked, per view; touch gets more help
  cone: { third: 0.3, first: 0.24, top: 0.16, touch: 0.34 },
  reach: 1.15, // as a share of the held food's range
  maxRange: 900,
  noTarget: 320, // how far a lobbed food flies when nobody is picked
  lead: 0.9, // how much of a rival's movement to aim ahead for (1 = all of it)
  pull: { mouse: 1.2, touch: 3.5 }, // third and first person: how fast the view drifts onto the picked rival (per second)
};

/** The rival to aim at when aiming along yaw, or null. view: third, first, top or touch. */
export function assistTarget(world, me, yaw, view) {
  const food = FOODS[attackType(me)], range = Math.min(ASSIST.maxRange, (food?.range || 400) * ASSIST.reach);
  const cone = ASSIST.cone[view] ?? ASSIST.cone.third;
  let best = null, bestScore = Infinity;
  for (const t of world.fighters) {
    if (!t.alive || t.air || !isFoe(me, t) || !canSee(me, t)) continue;
    const d = distXY(t.x, t.y, me.x, me.y), off = Math.abs(angleDiff(Math.atan2(t.y - me.y, t.x - me.x), yaw));
    // a wider cone up close, where a rival fills more of the view
    if (d > range || off > cone + Math.min(0.5, t.r / Math.max(d, 1))) continue;
    const score = off * 400 + d * 0.2;
    if (score < bestScore && lineOfSight(world, me.x, me.y, t.x, t.y)) [best, bestScore] = [t, score];
  }
  return best;
}

/** Where to throw to meet rival t: aims ahead of a moving rival by the food's flight time. */
export function leadAim(me, t, type = attackType(me)) {
  const food = FOODS[type], d = distXY(t.x, t.y, me.x, me.y);
  const flight = food?.speed && food.kind !== 'melee' ? d / (food.speed * 60) : 0;
  const x = t.x + (t.vx || 0) * flight * ASSIST.lead, y = t.y + (t.vy || 0) * flight * ASSIST.lead;
  return { angle: Math.atan2(y - me.y, x - me.x), dist: distXY(x, y, me.x, me.y) };
}

/** Points an intent along yaw, onto the helped target if there is one. Returns the target. */
export function aimAlong(world, me, yaw, view, intent) {
  const t = assistTarget(world, me, yaw, view);
  if (!t) {
    intent.angle = yaw;
    intent.aimDist = ASSIST.noTarget;
    return null;
  }
  const aim = leadAim(me, t);
  [intent.angle, intent.aimDist] = [aim.angle, aim.dist];
  return t;
}

/** Top view: nudges a throw that's close to a rival onto them (and ahead of them). Returns the target. */
export function aimNear(world, me, view, intent) {
  const t = assistTarget(world, me, intent.angle, view);
  if (!t) return null;
  const aim = leadAim(me, t);
  [intent.angle, intent.aimDist] = [aim.angle, aim.dist];
  return t;
}
