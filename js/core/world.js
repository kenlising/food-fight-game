/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Sets up a match from a seed: mode, theme, map, loot, ring and the fighters on their teams.
// The same seed and options always build the same match (needed for online play).
import { MODES, DEFAULT_MODE, DEFAULT_DIFFICULTY, mapSizeFor } from './config.js';
import { createRng } from '../shared/random.js';
import { ANIMALS } from '../fighters/animals.js';
import { ROLE_IDS } from '../fighters/roles.js';
import { createFighter } from '../fighters/fighter.js';
import { createBrain } from '../ai/brain.js';
import { seedLoot } from '../items/loot.js';
import { generateMap, spawnSpots } from '../world/map.js';
import { createRing } from '../world/ring.js';
import { createChef } from '../world/chef.js';
import { THEMES, THEME_IDS } from '../world/themes.js';
import { planDrop, planLandings, board } from '../world/drop.js';
import { placeKitchens } from '../world/recovery.js';

const validAnimal = (i) => (Number.isInteger(i) && i >= 0 && i < ANIMALS.length ? i : 0);

/**
 * Animals for one team (or, in a solo match, for the whole field): no repeats within it,
 * and every role turns up before any role doubles. taken: animals already chosen for it.
 */
function pickAnimals(rng, count, taken) {
  const pool = rng.shuffle(ANIMALS.map((_, i) => i).filter((i) => !taken.includes(i)));
  const missing = ROLE_IDS.filter((role) => !taken.some((i) => ANIMALS[i].role === role));
  const firsts = missing.map((role) => pool.find((i) => ANIMALS[i].role === role)).filter((i) => i !== undefined);
  return [...firsts, ...pool.filter((i) => !firsts.includes(i))].slice(0, count);
}

/**
 * humans: [{ animal: index, name }], all on the first team. Leave it empty for a CPU-only match.
 * drop: start on the Fiesta Balloon and drop in (the real game); without it everyone starts on
 * the ground at their team's spot (handy for tests).
 */
export function createWorld({ seed = 1, theme = 'random', humans = [], difficulty = DEFAULT_DIFFICULTY, mode = DEFAULT_MODE, drop = false } = {}) {
  const rng = createRng(seed);
  const modeId = MODES[mode] ? mode : DEFAULT_MODE, rules = MODES[modeId], size = mapSizeFor(modeId);
  const themeId = THEMES[theme] ? theme : rng.pick(THEME_IDS);
  const spots = spawnSpots(rules, size, rng.angle());
  const world = {
    seed, mode: modeId, size, theme: themeId, difficulty, rng,
    ...generateMap(rng, themeId, spots, size),
    ring: createRing(rng, size),
    chef: createChef(),
    fighters: [], shots: [], loot: [], hazards: [], events: [], airdrops: [], pings: [], cards: [], kitchens: [], drop: null,
    time: 0, lootTimer: 0, nextId: 1, aliveCount: 0, teams: rules.teams, teamsAlive: rules.teams, over: false, winner: -1, winnerTeam: -1,
  };
  world.kitchens = placeKitchens(rng, world, rules.teamSize > 1);
  seedLoot(world);

  // In a solo match every animal is different; in team modes each team is, but teams can share animals.
  const solo = rules.teamSize === 1;
  const players = humans.slice(0, solo ? rules.teams : rules.teamSize).map((h) => ({ animal: validAnimal(h.animal), name: h.name || '' }));
  const soloCpus = solo ? pickAnimals(rng, rules.teams - players.length, players.map((h) => h.animal)) : [];
  for (let team = 0; team < rules.teams; team++) {
    const mine = solo ? players.slice(team, team + 1) : team === 0 ? players : [];
    const cpus = solo
      ? (mine.length ? [] : [soloCpus.shift() ?? rng.int(0, ANIMALS.length - 1)])
      : pickAnimals(rng, rules.teamSize - mine.length, mine.map((h) => h.animal));
    const add = (animal, opts) => {
      const id = world.fighters.length, p = spots[id], f = createFighter(id, ANIMALS[animal], p.x, p.y, { ...opts, team });
      f.angle = Math.atan2(size / 2 - p.y, size / 2 - p.x);
      world.fighters.push(f);
    };
    mine.forEach((h) => add(h.animal, { human: true, name: h.name }));
    cpus.forEach((animal) => add(animal, { brain: createBrain(rng, difficulty) }));
  }
  world.aliveCount = world.fighters.length;
  // each team follows a leader (a player if it has one); see fighters/squad.js
  world.squads = Array.from({ length: rules.teams }, (_, team) => {
    const members = world.fighters.filter((f) => f.team === team);
    return { leader: (members.find((f) => f.human) || members[0]).id, spot: null, plan: null };
  });
  if (drop) {
    world.drop = planDrop(rng, size, world.ring);
    // every team has its own landing area, spread out; a team jumps together when its leader does
    const spots = planLandings(rng, world.drop, size, rules.teams);
    world.squads.forEach((s, team) => (s.plan = spots[team]));
    for (const f of world.fighters) board(f, world.drop);
  }
  return world;
}
