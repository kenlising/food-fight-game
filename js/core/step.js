/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Advances the whole match by one fixed step (TICK seconds). This is the heart
// of the game rules; everything that happens on the field happens from here.
import { TICK, ULT, REVIVE, AIRDROP } from './config.js';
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
import { updateDrop, updateAir, updateAirdrops, sendAirdrop } from '../world/drop.js';
import { addPing, updatePings } from '../world/pings.js';
import { knockOut, fighterById } from '../fighters/combat.js';
import { startRevive, updateRevive } from '../fighters/revive.js';
import { passLead, setSolo, setLandingSpot } from '../fighters/squad.js';
import { pickUpCards, startRecall, updateRecall, updateCards } from '../world/recovery.js';

/** inputs maps a human fighter's id to what that player wants to do this step. */
export function stepWorld(world, inputs = {}) {
  const dt = TICK;
  world.time += dt;
  // the ants, the chef and new loot wait until everyone has dropped in
  if (updateDrop(world, dt)) {
    const phase = world.ring.phase;
    updateRing(world.ring, world.rng, dt);
    if (world.ring.phase !== phase && world.ring.phase >= AIRDROP.fromPhase) sendAirdrop(world);
    updateChef(world, dt);
    respawnLoot(world, dt);
  }
  updateAirdrops(world, dt);
  updatePings(world, dt);
  updateCards(world, dt);
  for (const f of world.fighters) if (f.alive) updateFighter(world, f, dt, inputs[f.id]);
  separateFighters(world.fighters);
  updateShots(world, dt);
  updateHazards(world, dt);
  spoilLoot(world, dt);
}

const intentFor = (world, f, raw, dt) => (f.human ? cleanIntent(raw, f.angle) : think(world, f, dt));

/** Knocked down: crawl, bleed out slowly, and still feel the ants. Nothing else. */
function updateDowned(world, f, intent, dt) {
  f.downed.hp -= REVIVE.bleed * dt;
  if (f.downed.hp <= 0) return knockOut(world, f, fighterById(world, f.downed.by), f.downed.cause);
  f.angle = intent.angle;
  f.hidden = false;
  moveFighter(world, f, intent.mx, intent.my, dt);
  applyStorm(world, f, dt);
}

function updateFighter(world, f, dt, rawIntent) {
  if (f.air) {
    const intent = intentFor(world, f, rawIntent, dt);
    squadActions(world, f, intent);
    if (intent.ping) { // a ping on the way down also picks where the squad lands
      setLandingSpot(world, f, intent.pingX, intent.pingY);
      addPing(world, f, intent.pingX, intent.pingY);
    }
    return updateAir(world, f, intent, dt);
  }
  if (f.downed) return updateDowned(world, f, intentFor(world, f, rawIntent, dt), dt);
  tickTimers(f, dt);
  chargeUlt(f, ULT.perSecond * dt);
  tickStatuses(f, dt);
  spoilHeld(world, f, dt);
  updateEating(world, f, dt);

  const intent = intentFor(world, f, rawIntent, dt);
  act(world, f, intent);
  if (f.reviving >= 0) updateRevive(world, f, intent.fire, dt);
  if (f.recalling) updateRecall(world, f, intent.fire, dt);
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
  f.still = f.hidden && !f.moving && f.reveal <= 0 ? (f.still || 0) + dt : 0; // sneaking: keeping still while hidden
}

/** Team choices, any time: hand the lead to the next teammate, or split off from the team (or rejoin it). */
function squadActions(world, f, it) {
  if (it.lead) passLead(world, f);
  if (it.split) setSolo(world, f, !f.solo);
}

/** Carries out the button presses in an intent, in a fixed order. */
function act(world, f, it) {
  f.angle = it.angle;
  f.aimDist = it.aimDist;
  squadActions(world, f, it);
  if (isBusy(f)) return;
  if (it.slot >= 0) selectSlot(f, it.slot);
  if (it.drop) dropActive(world, f);
  if (it.ping) addPing(world, f, it.pingX, it.pingY);
  // grab does the most useful thing in reach: revive, pick up a lunch card, cook at a kitchen, see the chef, then food
  if (it.grab && !startRevive(world, f) && !pickUpCards(world, f) && !startRecall(world, f) && !visitChef(world, f)) grabNearest(world, f);
  if (it.eat) startEating(world, f);
  if (it.skill) useSkill(world, f);
  if (it.ult) useUlt(world, f);
  if (it.dash) startDash(world, f, it.mx, it.my);
  if (it.fire) attack(world, f);
}
