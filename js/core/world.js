/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Sets up a match from a seed: theme, map, loot, ring and the eight fighters.
// The same seed and options always build the same match (needed for online play).
import { FIGHTER_COUNT, MAP_SIZE, DEFAULT_DIFFICULTY } from './config.js';
import { createRng } from '../shared/random.js';
import { ANIMALS } from '../fighters/animals.js';
import { ROLE_IDS } from '../fighters/roles.js';
import { createFighter } from '../fighters/fighter.js';
import { createBrain } from '../ai/brain.js';
import { seedLoot } from '../items/loot.js';
import { generateMap, spawnPoint } from '../world/map.js';
import { createRing } from '../world/ring.js';
import { createChef } from '../world/chef.js';
import { THEMES, THEME_IDS } from '../world/themes.js';

const validAnimal = (i) => (Number.isInteger(i) && i >= 0 && i < ANIMALS.length ? i : 0);

/** humans: [{ animal: index, name }]. Leave it empty for a CPU-only match. */
export function createWorld({ seed = 1, theme = 'random', humans = [], difficulty = DEFAULT_DIFFICULTY } = {}) {
  const rng = createRng(seed);
  const themeId = THEMES[theme] ? theme : rng.pick(THEME_IDS);
  const spawnOffset = rng.angle();
  const world = {
    seed, theme: themeId, difficulty, rng,
    ...generateMap(rng, themeId, spawnOffset),
    ring: createRing(rng),
    chef: createChef(),
    fighters: [], shots: [], loot: [], hazards: [], events: [],
    time: 0, lootTimer: 0, nextId: 1, aliveCount: 0, over: false, winner: -1,
  };
  seedLoot(world);

  const players = humans.slice(0, FIGHTER_COUNT).map((h) => ({ animal: validAnimal(h.animal), name: h.name || '' }));
  const taken = new Set(players.map((h) => h.animal));
  // CPUs are picked at random, but so that every role turns up in each match.
  const pool = rng.shuffle(ANIMALS.map((_, i) => i).filter((i) => !taken.has(i)));
  const missing = ROLE_IDS.filter((role) => !players.some((h) => ANIMALS[h.animal].role === role));
  const firsts = missing.map((role) => pool.find((i) => ANIMALS[i].role === role)).filter((i) => i !== undefined);
  const cpuAnimals = [...firsts, ...pool.filter((i) => !firsts.includes(i))];
  const spots = rng.shuffle(Array.from({ length: FIGHTER_COUNT }, (_, i) => spawnPoint(i, spawnOffset)));
  const add = (animal, opts) => {
    const id = world.fighters.length, p = spots[id], f = createFighter(id, ANIMALS[animal], p.x, p.y, opts);
    f.angle = Math.atan2(MAP_SIZE / 2 - p.y, MAP_SIZE / 2 - p.x);
    world.fighters.push(f);
  };
  players.forEach((h) => add(h.animal, { human: true, name: h.name }));
  while (world.fighters.length < FIGHTER_COUNT) add(cpuAnimals.shift() ?? rng.int(0, ANIMALS.length - 1), { brain: createBrain(rng, difficulty) });
  world.aliveCount = world.fighters.length;
  return world;
}
