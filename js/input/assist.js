/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Aim help for the third and first person views: with no mouse pointer on the field, a throw
// goes where you look, nudged onto a rival near the middle of the view. Only a rival you can
// really see counts (not a teammate, not one hidden in a bush, not one behind a wall).
import { angleDiff, distXY } from '../shared/math.js';
import { lineOfSight } from '../world/map.js';
import { isFoe } from '../fighters/fighter.js';
import { FOODS } from '../items/foods.js';
import { attackType } from '../items/inventory.js';
import { canSee } from '../render/sight.js';

export const ASSIST = {
  cone: { third: 0.22, first: 0.17 }, // how far off the middle (radians) a rival can be and still be picked
  reach: 1.15, // as a share of the held food's range
  maxRange: 900,
  noTarget: 320, // how far a lobbed food flies when nobody is picked
};

/** The rival to aim at when looking along yaw, or null. */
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

/** Points an intent along yaw, onto the helped target if there is one. Returns the target. */
export function aimAlong(world, me, yaw, view, intent) {
  const t = assistTarget(world, me, yaw, view);
  intent.angle = t ? Math.atan2(t.y - me.y, t.x - me.x) : yaw;
  intent.aimDist = t ? distXY(t.x, t.y, me.x, me.y) : ASSIST.noTarget;
  return t;
}
