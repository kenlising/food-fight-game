/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Ground hazards left behind during the fight: carabao mud, honey pools, popcorn musk and banana peels.
// The animal who made a hazard is never caught by it.
import { emit } from '../core/events.js';
import { distXY, removeWhere, unit } from '../shared/math.js';
import { isFoe, knock } from '../fighters/fighter.js';
import { applyStatus } from '../fighters/status.js';

export const HAZARDS = {
  mud: { radius: 34, life: 5, statuses: [['muddy', 0.5]] },
  honey: { radius: 90, life: 6, statuses: [['slow', 0.4], ['sticky', 0.4]] },
  musk: { radius: 170, life: 7, statuses: [['weak', 0.4], ['stinky', 0.4], ['slow', 0.4]] }, // binturong popcorn cloud
  banana: { radius: 20, life: 30, slip: { stun: 0.9, slide: 520 } }, // one use, then gone
};
const MAX_HAZARDS = 80;

/** lifeMul stretches how long it lasts (Support animals' zones last longer). */
export function addHazard(world, kind, x, y, owner, lifeMul = 1) {
  const h = HAZARDS[kind];
  if (world.hazards.length >= MAX_HAZARDS) world.hazards.shift();
  world.hazards.push({ kind, x, y, r: h.radius, life: h.life * lifeMul, owner });
}

export const addMud = (world, x, y, owner) => addHazard(world, 'mud', x, y, owner);

function slip(world, h, f) {
  const { stun, slide } = HAZARDS[h.kind].slip;
  let [dx, dy] = unit(f.vx, f.vy);
  if (!dx && !dy) [dx, dy] = [Math.cos(f.angle), Math.sin(f.angle)];
  applyStatus(f, 'stun', stun, 0, h.owner);
  knock(f, dx, dy, slide);
  h.life = 0;
  emit(world, 'slip', { id: f.id, x: f.x, y: f.y });
}

export function updateHazards(world, dt) {
  for (const h of world.hazards) {
    h.life -= dt;
    const def = HAZARDS[h.kind];
    for (const f of world.fighters) {
      if (h.life <= 0 || !f.alive || f.air || !isFoe(world.fighters[h.owner], f) || f.motion?.kind === 'leap' || distXY(f.x, f.y, h.x, h.y) >= h.r + (def.slip ? f.r : 0)) continue;
      if (def.slip) slip(world, h, f);
      else for (const [name, time] of def.statuses) applyStatus(f, name, time);
    }
  }
  removeWhere(world.hazards, (h) => h.life <= 0);
}
