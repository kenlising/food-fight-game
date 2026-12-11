/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Secret passages: fake walls you can walk through, and burrow pairs that
// pop you out somewhere else on the map. Both stay hidden until someone finds them.
import { SECRETS } from '../core/config.js';
import { emit } from '../core/events.js';
import { distXY, circleHitsRect } from '../shared/math.js';
import { pushOutOfSolids } from './map.js';

export function updateSecrets(world, f) {
  for (const w of world.walls) {
    if (w.fake && !w.found && circleHitsRect(w, f.x, f.y, f.r)) {
      w.found = true;
      emit(world, 'secret', { id: f.id, x: f.x, y: f.y, what: 'passage' });
    }
  }
  for (const b of world.burrows) {
    const d = distXY(b.x, b.y, f.x, f.y);
    if (!b.found && d < SECRETS.burrowRevealDistance) {
      b.found = true;
      emit(world, 'secret', { id: f.id, x: b.x, y: b.y, what: 'burrow' });
    }
    if (d < f.r && f.burrowCooldown <= 0 && !f.motion) {
      travel(world, f, b, world.burrows[b.pair]);
      return;
    }
  }
}

function travel(world, f, from, to) {
  to.found = true;
  const a = world.rng.angle();
  f.x = to.x + Math.cos(a) * 40;
  f.y = to.y + Math.sin(a) * 40;
  pushOutOfSolids(world, f);
  f.burrowCooldown = SECRETS.burrowCooldown;
  emit(world, 'teleport', { id: f.id, fromX: from.x, fromY: from.y, x: f.x, y: f.y });
}
