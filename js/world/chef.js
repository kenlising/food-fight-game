/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The wandering chef: turns up somewhere inside the safe zone, upgrades one armor
// piece for each food you hand over, and packs up after a while or when out of
// ingredients. The chef can't be hurt, and everyone sees them on the minimap.
import { CHEF } from '../core/config.js';
import { emit } from '../core/events.js';
import { distXY } from '../shared/math.js';
import { activeWeapon, takeActive, autoSelect } from '../items/inventory.js';
import { upgradeTarget, upgradePiece } from '../items/armor.js';
import { insideMap, isClear } from './map.js';
import { isOutside } from './ring.js';

export const createChef = () => ({ here: false, x: 0, y: 0, timer: CHEF.firstArrive, uses: 0 });

function arrive(world) {
  const { rng, ring } = world, n = ring.next, chef = world.chef;
  for (let i = 0; i < 40; i++) {
    const a = rng.angle(), q = rng.range(0, n.r * 0.6), x = n.x + Math.cos(a) * q, y = n.y + Math.sin(a) * q;
    if (insideMap(world, x, y, 80) && isClear(world, x, y, CHEF.radius + 20) && !isOutside(ring, x, y, 40)) {
      Object.assign(chef, { here: true, x, y, timer: CHEF.stay, uses: CHEF.uses });
      emit(world, 'chefArrive', { x, y });
      return;
    }
  }
  chef.timer = 2; // no room right now: try again soon
}

function leave(world) {
  const chef = world.chef;
  Object.assign(chef, { here: false, timer: CHEF.away });
  emit(world, 'chefLeave', { x: chef.x, y: chef.y });
}

export function updateChef(world, dt) {
  const chef = world.chef;
  chef.timer -= dt;
  if (chef.here && (chef.timer <= 0 || chef.uses <= 0 || isOutside(world.ring, chef.x, chef.y))) leave(world);
  else if (!chef.here && chef.timer <= 0 && !world.over) arrive(world);
}

export const nearChef = (world, f) => world.chef.here && distXY(f.x, f.y, world.chef.x, world.chef.y) < CHEF.reach + f.r;

/** What the chef would do for this fighter right now: { piece, food }, or null. */
export function chefOffer(world, f) {
  if (!nearChef(world, f)) return null;
  const food = activeWeapon(f), piece = upgradeTarget(f);
  return food && piece ? { piece, food } : null;
}

/** Hands the held food to the chef, who upgrades (or repairs) one armor piece. */
export function visitChef(world, f) {
  const offer = chefOffer(world, f);
  if (!offer) return false;
  takeActive(f);
  autoSelect(f);
  upgradePiece(offer.piece);
  world.chef.uses--;
  emit(world, 'upgrade', { id: f.id, x: f.x, y: f.y, slot: offer.piece.slot, level: offer.piece.level, food: offer.food.type });
  return true;
}
