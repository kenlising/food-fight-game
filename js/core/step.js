/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Advances the whole match by one fixed step (TICK seconds). This is the heart
// of the game rules; everything that happens on the field happens from here.
import { TICK, ULT } from './config.js';
import { cleanIntent } from './intent.js';
import { think, trackStuck } from '../ai/brain.js';
import { tickTimers, moveFighter, startDash, separateFighters, isBusy, chargeUlt } from '../fighters/fighter.js';
import { attack, applyBurn, applyStorm, updateShots } from '../fighters/combat.js';
import { useSkill, useUlt, updateMotion } from '../fighters/skills.js';
import { tickStatuses, hasStatus } from '../fighters/status.js';
import { selectSlot, spoilHeld, startEating, updateEating } from '../items/inventory.js';
import { collectLoot, dropActive, grabNearest, spoilLoot, respawnLoot } from '../items/loot.js';
import { inCover } from '../world/map.js';
import { updateRing } from '../world/ring.js';
import { updateHazards } from '../world/hazards.js';
import { updateSecrets } from '../world/secrets.js';
import { updateChef, visitChef } from '../world/chef.js';

/** inputs maps a human fighter's id to what that player wants to do this step. */
export function stepWorld(world, inputs = {}) {
  const dt = TICK;
  world.time += dt;
  updateRing(world.ring, world.rng, dt);
  updateChef(world, dt);
  for (const f of world.fighters) if (f.alive) updateFighter(world, f, dt, inputs[f.id]);
  separateFighters(world.fighters);
  updateShots(world, dt);
  updateHazards(world, dt);
  spoilLoot(world, dt);
  respawnLoot(world, dt);
}

function updateFighter(world, f, dt, rawIntent) {
  tickTimers(f, dt);
  chargeUlt(f, ULT.perSecond * dt);
  tickStatuses(f, dt);
  spoilHeld(world, f, dt);
  updateEating(world, f, dt);

  const intent = f.human ? cleanIntent(rawIntent, f.angle) : think(world, f, dt);
  act(world, f, intent);
  if (!updateMotion(world, f, dt)) {
    const step = moveFighter(world, f, intent.mx, intent.my, dt);
    if (f.brain) trackStuck(f.brain, step, dt, world.rng);
  }

  applyStorm(world, f, dt);
  applyBurn(world, f, dt);
  if (!f.alive) return;
  collectLoot(world, f);
  updateSecrets(world, f);
  f.hidden = f.reveal <= 0 && !hasStatus(f, 'stinky') && (hasStatus(f, 'invisible') || inCover(world, f));
}

/** Carries out the button presses in an intent, in a fixed order. */
function act(world, f, it) {
  f.angle = it.angle;
  f.aimDist = it.aimDist;
  if (isBusy(f)) return;
  if (it.slot >= 0) selectSlot(f, it.slot);
  if (it.drop) dropActive(world, f);
  if (it.grab && !visitChef(world, f)) grabNearest(world, f);
  if (it.eat) startEating(world, f);
  if (it.skill) useSkill(world, f);
  if (it.ult) useUlt(world, f);
  if (it.dash) startDash(world, f, it.mx, it.my);
  if (it.fire) attack(world, f);
}
