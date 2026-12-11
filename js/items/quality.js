/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Quality tiers. Better food hits harder and lasts longer.
// As a food wears down, its power slips from 100% toward MIN_FRESH_POWER.
import { clamp } from '../shared/math.js';

export const QUALITY = {
  good: { label: 'Good', power: 1, durability: 1, color: '#9fd36a', w: 60 },
  better: { label: 'Better', power: 1.22, durability: 1.3, color: '#4fc3ff', w: 30 },
  best: { label: 'Best', power: 1.45, durability: 1.6, color: '#ffb52e', w: 10 },
};
export const TIERS = Object.keys(QUALITY);
const MIN_FRESH_POWER = 0.75;

const TIER_WEIGHTS = TIERS.map((id) => ({ id, w: QUALITY[id].w }));
export const rollTier = (rng) => rng.weighted(TIER_WEIGHTS).id;

export const freshness = (weapon) => clamp(weapon.dur / weapon.max, 0, 1);

/** Damage multiplier from quality and how worn the food is. */
export const weaponPower = (weapon) =>
  QUALITY[weapon.tier].power * (MIN_FRESH_POWER + (1 - MIN_FRESH_POWER) * freshness(weapon));
