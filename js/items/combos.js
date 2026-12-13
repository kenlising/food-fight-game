/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Combo attacks: two DIFFERENT melee foods, one in each paw. Swings take turns between the paws,
// and after COMBO.build hits in a row (each within COMBO.window seconds of the last) the next
// swing is the pair's own finisher. (Two of the SAME melee food is dual wielding instead: see DUAL.)
//
// A finisher's numbers: reach (px from the swinger), arc (radians either side of the aim; 3.15 is
// all the way round), damage (scaled by both foods' quality and the usual multipliers), knockback
// (negative pulls the rival in), stun / slow (seconds), dash (px the swinger charges forward first,
// hitting everyone along the way), blast (a shockwave this wide, centred `at` px ahead).

export const COMBOS = {
  'baguette+candycane': {
    name: 'Bakery slam', color: '#e8394a',
    desc: 'Hammer and loaf come down together: a shockwave that flings and dizzies everyone in front.',
    reach: 0, arc: 0, damage: 44, knockback: 460, stun: 0.6, blast: { at: 70, r: 105 },
  },
  'baguette+spaghetti': {
    name: 'Noodle lasso', color: '#f2cf6a',
    desc: 'The noodle snags a rival from far away and yanks them onto a baguette thrust.',
    reach: 210, arc: 0.4, damage: 46, knockback: -9999, stun: 0.35,
  },
  'baguette+fishsticks': {
    name: 'Fish-and-loaf whirl', color: '#d9a35a',
    desc: 'Spin round with both paws out, hitting everyone close by and knocking them away.',
    reach: 100, arc: 3.15, damage: 34, knockback: 380,
  },
  'candycane+spaghetti': {
    name: 'Candy yo-yo', color: '#ff7a9a',
    desc: 'Whip the hammer out on the noodle: long reach, pulls the rival in and leaves them dizzy.',
    reach: 180, arc: 0.45, damage: 32, knockback: -9999, stun: 1.1,
  },
  'candycane+fishsticks': {
    name: 'Sugar rush', color: '#ff5a7a',
    desc: 'Charge straight ahead, stabbing and smashing everyone in the way.',
    reach: 70, arc: 0.9, damage: 36, knockback: 300, stun: 0.5, dash: 140,
  },
  'fishsticks+spaghetti': {
    name: 'Fishing line', color: '#e8a64a',
    desc: 'A wide lash of noodle hooked with fish sticks: hits a whole arc, reels them in and slows them.',
    reach: 165, arc: 0.95, damage: 26, knockback: -9999, slow: 2.5,
  },
};

/** The combo key for two food types (order doesn't matter), or null if they make no combo. */
export const comboKey = (a, b) => {
  if (!a || !b || a === b) return null;
  const key = [a, b].sort().join('+');
  return COMBOS[key] ? key : null;
};
