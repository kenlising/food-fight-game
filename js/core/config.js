/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Every tuning knob in one place. Change a number here to rebalance the game.

export const MAP_SIZE = 2600; // the base field size; each mode scales it (see MODES)
export const FIGHTER_COUNT = 8; // in a solo match

// Ways to play: how many teams, how many animals per team, and how much bigger the field is.
// Everything on the field (props, cover, loot, the ring) grows with the area, so a big map
// feels as full as a small one. Teammates can't hurt each other; the last team standing wins.
export const MODES = {
  solo: { label: 'Solo', teams: 8, teamSize: 1, scale: 2.1 },
  trio: { label: '3 vs 3', teams: 2, teamSize: 3, scale: 1.9 },
  quad: { label: '4 vs 4', teams: 2, teamSize: 4, scale: 2 },
  five: { label: '5 vs 5', teams: 2, teamSize: 5, scale: 2.2 },
  squads: { label: 'Squads', teams: 12, teamSize: 5, scale: 3.6 },
};
export const DEFAULT_MODE = 'solo';
/** A team mode's field is this many pixels across. */
export const mapSizeFor = (mode) => Math.round(MAP_SIZE * (MODES[mode] || MODES.solo).scale);
export const TICK = 1 / 60; // the game rules always advance in steps of this many seconds

export const FIGHTER = {
  spawnGap: 70, // how far apart teammates start
  hpScale: 2.6, // every animal's health is its listed hp times this, so fights last longer
  eatScale: 2, // eating heals this much more than a food's listed heal (kept in step with hpScale)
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
  shrinkTime: 24,
  timeGrowth: 0.6, // on a bigger field the waits and shrinks take longer, by (field scale) to this power
  closeSpeed: 4, // after the final circle's wait, it keeps closing this many pixels a second, so every match ends
  firstWait: 38,
  waitDrop: 5, // each wait after the first is this many seconds shorter, so the ring speeds up as the match goes on
  minWait: 14,
  baseDps: 5, // the ants' bite (health a second), times FIGHTER.hpScale so it keeps up with the bigger health pools
  dpsPerPhase: 4,
  tick: 0.5,
  firstOffset: 0.12, // the first circle's middle can be this share of the field away from the field's middle
  drift: [0.25, 0.95], // each new circle moves this share of the room it has inside the last one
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

// Named places (world/places.js), per solo-sized field (more on bigger ones, by area): villages
// gather the theme's buildings (perVillage of them, ring px from the middle) round a plaza with
// plazaLoot extra foods; groves grow groveShare of the trees (or boulders) close together. gap: the
// least room between places; pathWidth: the dirt paths joining them.
export const PLACES = {
  villages: 0.8, groves: 0.7, villageR: 380, plaza: 110, ring: [205, 300], perVillage: [3, 5],
  groveR: [260, 360], groveShare: 0.6, gap: 300, pathWidth: 64, plazaLoot: 2,
  landmark: 200, // a building this big (half its diagonal, px) is a landmark: a named place of its own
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

// hiddenSight: how close a rival must be to spot you hidden in cover; keep still for stillTime
// seconds (sneaking) and they must come even closer, stillSight.
export const VISION = { hiddenSight: 110, stillSight: 55, stillTime: 1 };

// Ultimates fill up to charge: a little every second, and more from dealing and taking damage.
// perDamage*: per point of damage; with health scaled up (FIGHTER.hpScale) fights deal more damage, so these are smaller
export const ULT = { charge: 100, perSecond: 0.6, perDamageDealt: 0.28, perDamageTaken: 0.14 };

// Armor on the ground: how many at the start, the most at once, the chance a respawn
// is armor, and the chance a piece is already level 2.
export const ARMOR_LOOT = { start: 9, max: 12, chance: 0.15, level2Chance: 0.2 };

// The wandering chef: seconds until the first visit, how long they stay and stay away,
// upgrades per visit, and how close you must be to hand over food.
export const CHEF = { firstArrive: 25, stay: 30, away: 18, uses: 4, reach: 60, radius: 26 };

// For the first seconds CPUs focus on grabbing food and only fight whoever comes close.
// roam: for the first roamPhases ring phases, CPUs explore this far around where they are instead of crowding the middle
export const CALM_START = { time: 45, sight: 280, roam: 650, roamPhases: 2 };

// Bot skill is aim accuracy and lead (0 to 1), react multiplies how long they
// take to start shooting a new target, sight is how far they can spot you.
export const DIFFICULTY = {
  easy: { label: 'Easy', skill: [0.2, 0.5], react: 1.8, sight: 480, skillUse: 0.4 },
  normal: { label: 'Normal', skill: [0.45, 0.9], react: 1, sight: 620, skillUse: 0.8 },
  hard: { label: 'Hard', skill: [0.8, 1], react: 0.5, sight: 720, skillUse: 1 },
};
export const DEFAULT_DIFFICULTY = 'normal';

// Hills (see world/terrain.js). cell: pixels between height points; rim: flat border; pad: slope
// around levelled ground; eye: how high above the ground an animal sees from; uphill/downhill:
// how much a slope slows or speeds walking (capped by the Max values); highGround: how much higher
// a thrower must stand to hit highGroundBonus times as hard.
// Cliffs: raised plateaus (mesas) with sheer rock sides, only climbable up their ramp. mesaHeight:
// how tall; ramp: the ramp's length; rampHalf: half its width as an angle; foot: the cliff's thickness.
export const CLIFF = { mesaHeight: [190, 240], radius: [170, 260], ramp: 280, rampHalf: 0.3, foot: 22, below: 30,
  // stepping off a drop this high (px) opens the banana leaf: you float down at glideFall px a second, a little quicker on your feet
  glideFrom: 60, glideFall: 110, glideSpeed: 1.15 };
export const TERRAIN = { cell: 40, rim: 160, pad: 70, eye: 30, uphill: 0.7, uphillMax: 0.35, downhill: 0.5, downhillMax: 0.15, highGround: 40, highGroundBonus: 1.15 };

// Melee foods hold their own against throwers: you move faster holding one, a swing lunges at a
// rival just out of reach (lunge: extra reach in pixels; lungeArc: extra aim leeway), and a swing
// knocks flying food back the way it came (deflect: true).
/**
 * How hits feel (drawing and sound only, never the rules): a short hit-pause that slows the
 * game for a blink (seconds, and how fast time runs during it), a small shake when you land a
 * melee hit, and the red arcs that point at whoever hurt you.
 */
export const FEEL = {
  pause: { melee: 0.05, backstab: 0.09, ko: 0.12, hurt: 0.04 }, pauseSpeed: 0.15,
  dealShake: 3, hurtFrom: { life: 1.4, max: 4 },
};
// guard: holding a melee food, thrown food that hits you from the front (within guardArc radians
// of where you face) is partly blocked by it, so closing in on a thrower isn't a slog.
export const MELEE = { speed: 1.14, lunge: 125, lungeArc: 0.4, deflect: true, graze: 6, guard: 0.75, guardArc: 1.05 }; // graze: extra hit leeway for thrown food (px)
// Dual wielding: two of the same melee food, one in each paw. A hit-and-run assassin's kit to close
// the gap on ranged food: quicker swings (cooldown), a longer lunge (px), quicker feet (speed), a burst
// of speed after a hit to get away (dashAfterHit seconds), and extra damage hitting a rival from
// behind or out of hiding (backstab; behind = within backArc radians of their back).
// Combo attacks (two different melee foods, see js/items/combos.js): land `build` hits in a row,
// each within `window` seconds of the last, and the next swing is the pair's finisher. The
// finisher wears each food by `wear` uses and takes `cooldown` times the slower food's reload.
export const COMBO = { build: 2, window: 2.2, wear: 2, cooldown: 1.3, swing: 1.8 };
export const DUAL = { cooldown: 0.7, damage: 1.1, lunge: 70, speed: 1.08, dashAfterHit: 0.9, backstab: 1.4, backArc: 1.2 };

// The drop-in: everyone rides the Fiesta Balloon across the field, jumps, and glides down.
// height: how high the balloon flies; speed: how fast it crosses (px/s); fall: how fast a glider
// sinks; glideSpeed: sideways gliding speed as a share of running speed. CPU teams spread their
// landing spots out over the field (see world/drop.js), so the first fights take a while.
export const DROP = { height: 600, speed: 230, fall: 80, glideSpeed: 1.7, edge: 120 }; // edge: no jumping this close to the field's edge
// A packed lunch: everyone lands with one random fighting food (not rolls) a few steps away, so
// the first fight isn't 30 throws of dinner rolls. dist: how far from the landing spot (px).
export const LUNCH = { dist: [55, 95], tier: 'good' };

// The chef's air deliveries: from this ring phase on, one crate per phase floats down into the
// next circle carrying best-quality food and top armor. lure: how far CPUs will go for one.
export const AIRDROP = { fromPhase: 1, height: 900, fall: 70, foods: 2, lure: 1300 };

// Team modes: knocked down instead of out while a teammate stands. downHp: damage a downed
// animal can still take; bleed: how fast that drains (per second); crawl: speed while down;
// time: seconds to revive; reach: how close a reviver must stand; hp: health after a revive.
export const REVIVE = { downHp: 150, bleed: 3, crawl: 0.3, time: 4, reach: 60, hp: 0.3 };

// Bringing knocked-out teammates back (team modes): kitchens per solo-sized field width (more on bigger
// ones); cardLife: seconds a dropped lunch card stays good; time: seconds of cooking at a kitchen;
// hp: health share on coming back; height: how high they glide in from.
export const RECOVER = { kitchens: 3, cardLife: 90, reach: 60, time: 5, hp: 0.5, height: 360 };

// Pings: marks for your team. life: seconds a ping lasts; max: pings one animal can have up.
export const PING = { life: 12, max: 3, reach: 90 };
