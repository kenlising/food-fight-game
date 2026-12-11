/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Every tuning knob in one place. Change a number here to rebalance the game.

export const MAP_SIZE = 2600;
export const FIGHTER_COUNT = 8;
export const TICK = 1 / 60; // the game rules always advance in steps of this many seconds

export const FIGHTER = {
  radius: 22,
  speedScale: 62, // animal speed x this = pixels per second
  dashTime: 0.18,
  dashBoost: 2.8,
  dashCooldown: 1.5,
  knockDecay: 6,
  spawnRadius: 1120,
  flashTime: 0.12,
  swingTime: 0.25,
  revealTime: 1, // seconds you stay visible in cover after attacking
  eatTime: 0.6, // munching takes this long; you can't attack meanwhile
  eatSlow: 0.45,
  slots: 2,
};

// The marching-ant ring: each radius is one circle; it waits, then shrinks to the next.
export const RING = {
  radii: [1900, 1250, 850, 560, 340, 180, 70],
  shrinkTime: 16,
  closeSpeed: 4, // after the final circle's wait, it keeps closing this many pixels a second, so every match ends
  firstWait: 20,
  minWait: 10,
  baseDps: 3,
  dpsPerPhase: 2.2,
  tick: 0.5,
};

export const LOOT = {
  startWeapons: 44,
  startBoxes: 10,
  maxWeapons: 46,
  maxBoxes: 12,
  respawnEvery: 4,
  boxChance: 0.3,
  reach: 18,
  dropDistance: 46,
  groundSpoil: 0.5, // food on the ground rots at this fraction of its held rate
};

export const SECRETS = {
  rooms: 2,
  roomSize: 270,
  wallThickness: 30,
  looseWalls: 10,
  burrowPairs: 3,
  burrowRevealDistance: 90,
  burrowCooldown: 3,
};

export const VISION = { hiddenSight: 110 };

// Ultimates fill up to charge: a little every second, and more from dealing and taking damage.
export const ULT = { charge: 100, perSecond: 1, perDamageDealt: 1, perDamageTaken: 0.5 };

// Armor on the ground: how many at the start, the most at once, the chance a respawn
// is armor, and the chance a piece is already level 2.
export const ARMOR_LOOT = { start: 9, max: 12, chance: 0.15, level2Chance: 0.2 };

// The wandering chef: seconds until the first visit, how long they stay and stay away,
// upgrades per visit, and how close you must be to hand over food.
export const CHEF = { firstArrive: 25, stay: 30, away: 18, uses: 4, reach: 60, radius: 26 };

// For the first seconds CPUs focus on grabbing food and only fight whoever comes close.
export const CALM_START = { time: 15, sight: 280 };

// Bot skill is aim accuracy and lead (0 to 1), react multiplies how long they
// take to start shooting a new target, sight is how far they can spot you.
export const DIFFICULTY = {
  easy: { label: 'Easy', skill: [0.2, 0.5], react: 1.8, sight: 480, skillUse: 0.4 },
  normal: { label: 'Normal', skill: [0.45, 0.9], react: 1, sight: 620, skillUse: 0.8 },
  hard: { label: 'Hard', skill: [0.8, 1], react: 0.5, sight: 720, skillUse: 1 },
};
export const DEFAULT_DIFFICULTY = 'normal';
