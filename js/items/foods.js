/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The food weapons, in three roles: melee, ranged and support.
// kind decides how it's used:
//   melee     a close-up swing (stun: dizzies; negative knockback pulls toward you)
//   throw     flies straight (pellets: several at once; blast: explodes where it stops)
//   boomerang flies out, curves back to the thrower, hits on the way out and back
//   sticky    sticks to whatever it hits, then explodes when the fuse runs out
//   lob       arcs over cover and bursts (cluster: rains kernels; zone: leaves a pool)
//   drink     sipping it gives you an effect instead of attacking
//   trap      drops something on the ground behind you
// onHit: an effect put on whoever gets hit: [effect, seconds, value]. push: knockback of a thrown hit.
// speed: pixels per frame at 60 fps. range: pixels. durability: uses when fresh.
// spoil: durability lost per second while held. heal: health from eating it fresh.
export const START_FOOD = 'roll';
export const PAW = 'paw'; // what you hit with when both slots are empty

export const FOOD_ROLES = {
  melee: { label: 'Melee', desc: 'Up close and personal.' },
  ranged: { label: 'Ranged', desc: 'Hit them before they reach you.' },
  support: { label: 'Support', desc: 'Buffs, healing, traps and zones.' },
};

export const FOODS = {
  // ---- natural attacks (not items) ----
  paw: { name: 'Paw swipe', role: 'melee', kind: 'melee', damage: 6, cooldown: 0.45, range: 52, arc: 1, knockback: 220,
    color: '#f4d39a', natural: true, desc: 'Both slots empty? You slap.' },
  kernel: { name: 'Popcorn', role: 'ranged', kind: 'lob', damage: 9, speed: 5, cooldown: 0, range: 0, radius: 5, blast: 46,
    knockback: 160, color: '#fff3c4', splat: 16, natural: true, desc: 'A single popped kernel.' },

  // ---- melee ----
  baguette: { name: 'Baguette sword', role: 'melee', kind: 'melee', damage: 28, cooldown: 0.5, range: 82, arc: 1.05, knockback: 480,
    durability: 24, spoil: 0.06, heal: 26, color: '#d9a35a', desc: 'A crusty sword with huge knockback.' },
  candycane: { name: 'Candy cane hammer', role: 'melee', kind: 'melee', damage: 40, cooldown: 0.9, range: 74, arc: 0.9, knockback: 300, stun: 0.7,
    durability: 16, spoil: 0.02, heal: 20, color: '#e8394a', desc: 'Slow, heavy smash that leaves rivals dizzy.' },
  spaghetti: { name: 'Spaghetti whip', role: 'melee', kind: 'melee', damage: 18, cooldown: 0.6, range: 150, arc: 0.32, knockback: -420, whip: true,
    durability: 20, spoil: 0.08, heal: 22, color: '#f2cf6a', desc: 'Long-reach lash that yanks rivals toward you.' },
  fishsticks: { name: 'Fish stick daggers', role: 'melee', kind: 'melee', damage: 11, cooldown: 0.2, range: 60, arc: 0.8, knockback: 120,
    durability: 40, spoil: 0.1, heal: 18, color: '#e8a64a', desc: 'Lightning-fast double stabs. Stay close!' },

  // ---- ranged ----
  roll: { name: 'Dinner roll', role: 'ranged', kind: 'throw', damage: 10, speed: 11, cooldown: 0.32, range: 500, radius: 7,
    durability: 30, spoil: 0.05, heal: 16, color: '#e2b26a', splat: 10, desc: 'Everyone starts with these. Soft but steady.' },
  tomato: { name: 'Tomato', role: 'ranged', kind: 'throw', damage: 18, speed: 10.5, cooldown: 0.36, range: 580, radius: 8,
    durability: 16, spoil: 0.08, heal: 18, color: '#d8322a', splat: 18, desc: 'Reliable long-range splat.' },
  croissant: { name: 'Croissant', role: 'ranged', kind: 'boomerang', damage: 18, speed: 10, cooldown: 0.7, range: 360, radius: 11,
    durability: 14, spoil: 0.06, heal: 20, color: '#e8a64a', splat: 12, desc: 'A boomerang: hits on the way out and on the way back.' },
  boba: { name: 'Boba blaster', role: 'ranged', kind: 'throw', damage: 4, speed: 14, cooldown: 0.13, range: 440, radius: 5, jitter: 0.09, sound: 'spray',
    durability: 45, spoil: 0.12, heal: 14, color: '#3b2a22', splat: 7, desc: 'Rapid-fire tapioca pearls.' },
  pizza: { name: 'Pizza stars', role: 'ranged', kind: 'throw', damage: 9, speed: 11, cooldown: 0.55, range: 420, radius: 8, pellets: 3, spread: 0.4,
    durability: 14, spoil: 0.05, heal: 24, color: '#f2b632', splat: 14, desc: 'Throws three spinning slices at once.' },
  icecream: { name: 'Ice cream cone', role: 'ranged', kind: 'throw', damage: 12, speed: 10, cooldown: 0.5, range: 480, radius: 9, onHit: ['chilled', 2.5],
    durability: 14, spoil: 0.15, heal: 20, color: '#ffc2dc', splat: 20, desc: 'Brain-freeze hits slow rivals down. Melts fast!' },
  chili: { name: 'Chili flamer', role: 'ranged', kind: 'throw', damage: 3, speed: 9, cooldown: 0.08, range: 220, radius: 6, jitter: 0.18, onHit: ['burn', 2.5, 3], push: 20,
    durability: 60, spoil: 0.1, heal: 10, color: '#ff5a1f', splat: 8, decalChance: 0.2, sound: 'spray', desc: 'Short fire stream that sets rivals burning.' },
  seeds: { name: 'Seed sniper', role: 'ranged', kind: 'throw', damage: 30, speed: 24, cooldown: 1.2, range: 860, radius: 5, jitter: 0.005, push: 280,
    durability: 8, spoil: 0.03, heal: 16, color: '#2a1a14', splat: 8, desc: 'Watermelon-seed sniper: slow to fire, hits hard from very far.' },
  hotdog: { name: 'Hotdog launcher', role: 'ranged', kind: 'throw', damage: 20, speed: 9, cooldown: 0.9, range: 620, radius: 9,
    blast: 70, knockback: 380, durability: 6, spoil: 0.04, heal: 30, color: '#c8553a', splat: 30, desc: 'Hotdog rockets that explode on impact.' },
  pbj: { name: 'PB&J sticky bomb', role: 'ranged', kind: 'sticky', damage: 38, speed: 8, cooldown: 1, range: 420, radius: 10,
    blast: 95, fuse: 1.5, knockback: 520, durability: 4, spoil: 0.03, heal: 34, color: '#8a4fbf', splat: 50, desc: 'Sticks to whoever it hits, then goes boom.' },
  popcorn: { name: 'Popcorn bomb', role: 'ranged', kind: 'lob', damage: 16, speed: 7, cooldown: 1.2, range: 460, radius: 13,
    blast: 70, knockback: 260, cluster: { count: 7, spread: 150 }, durability: 4, spoil: 0.02, heal: 24,
    color: '#f6e7a8', splat: 40, desc: 'Lobbed bucket that bursts and rains exploding kernels.' },

  // ---- support ----
  soda: { name: 'Soda', role: 'support', kind: 'drink', cooldown: 1.2, drink: ['speed', 6],
    durability: 3, spoil: 0.01, heal: 12, color: '#4fc3ff', desc: 'Sip for a 6-second speed boost. Three sips a can.' },
  smoothie: { name: 'Berry smoothie', role: 'support', kind: 'drink', cooldown: 1.2, drink: ['regen', 6, 7],
    durability: 2, spoil: 0.03, heal: 20, color: '#b04fbf', desc: 'Sip to heal 109 health over 6 seconds.' },
  shake: { name: 'Protein shake', role: 'support', kind: 'drink', cooldown: 1.2, drink: ['power', 7],
    durability: 2, spoil: 0.02, heal: 14, color: '#c99a5b', desc: 'Sip for 7 seconds of 30% harder hits.' },
  jello: { name: 'Jello shield', role: 'support', kind: 'drink', cooldown: 1.5, drink: ['shield', 10, 40],
    durability: 2, spoil: 0.02, heal: 12, color: '#4fd18a', desc: 'A wobbly shield that soaks the next 104 damage.' },
  fortune: { name: 'Fortune cookie', role: 'support', kind: 'drink', cooldown: 1, drink: 'fortune',
    durability: 1, spoil: 0.01, heal: 10, color: '#e8c07a', desc: 'Crack it open for a random buff.' },
  banana: { name: 'Banana peels', role: 'support', kind: 'trap', cooldown: 0.8, trap: 'banana',
    durability: 3, spoil: 0.02, heal: 14, color: '#f7d64a', desc: 'Drop a peel behind you. Rivals who step on it slip and get dizzy.' },
  honey: { name: 'Honey pot', role: 'support', kind: 'lob', damage: 8, speed: 7, cooldown: 1.2, range: 420, radius: 12, blast: 40, knockback: 80, zone: 'honey',
    durability: 3, spoil: 0.01, heal: 28, color: '#f2a91a', splat: 40, desc: 'Lobbed pot that leaves a sticky pool: slow, and no dashing.' },
};

// What spawns on the ground, by weight: repeat a name to make it commoner.
export const FOOD_POOL = [
  'roll', 'tomato', 'tomato', 'tomato', 'croissant', 'croissant', 'boba', 'boba', 'pizza', 'pizza', 'icecream', 'icecream',
  'chili', 'chili', 'seeds', 'hotdog', 'pbj', 'popcorn',
  'baguette', 'baguette', 'candycane', 'candycane', 'spaghetti', 'spaghetti', 'fishsticks', 'fishsticks',
  'soda', 'soda', 'smoothie', 'smoothie', 'shake', 'jello', 'fortune', 'banana', 'banana', 'honey',
];

/** Foods you aim and attack with (not drinks or traps). */
export const isAttackFood = (type) => !['drink', 'trap'].includes(FOODS[type].kind);

/** Rough damage per second, used by CPUs to judge which food is better. */
export const foodDps = (type) => {
  const f = FOODS[type];
  if (!f.damage) return 0;
  const extra = (f.cluster ? f.cluster.count * FOODS.kernel.damage * 0.4 : 0) + (f.onHit?.[0] === 'burn' ? f.onHit[2] * 2 : 0);
  return ((f.damage * (f.pellets || 1)) + extra) / f.cooldown;
};
