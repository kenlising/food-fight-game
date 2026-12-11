/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Food Toss: a quick 2D carnival minigame. Cardboard cut-outs of the animals slide along
// three rails; lob tomatoes at them before time runs out. Hit several in a row for a bigger
// combo. Golden lunchboxes are worth extra; don't splat the chef!
// Like the battle rules, this never draws anything and is seeded, so tests can check it.
import { createRng } from '../shared/random.js';
import { ANIMALS } from '../fighters/animals.js';

export const STAGE = { w: 800, h: 500, throwX: 400, throwY: 470 };
export const TOSS = {
  time: 45, // seconds per round
  cooldown: 0.25, // between throws
  flight: 0.38, // how long a tomato is in the air
  lanes: [{ y: 150, scale: 0.7 }, { y: 250, scale: 0.85 }, { y: 350, scale: 1 }], // back rails look smaller
  hitRadius: 34, // at full size
  spawn: [1.2, 0.55], // seconds between cut-outs: at the start, at the end
  speed: [90, 190], // how fast they slide (px/s), before speeding up
  points: { rival: 10, box: 30, chef: -15 },
  odds: { box: 0.08, chef: 0.12 },
  comboStep: 3, // every 3 hits in a row adds 1 to the multiplier
  maxMult: 4,
};

export function createToss(seed, animal = 0) {
  return { rng: createRng(seed), animal, time: TOSS.time, score: 0, combo: 0, best: 0, hits: 0, throws: 0, cooldown: 0, spawnIn: 0.4, targets: [], shots: [], splats: [], pops: [], over: false, nextId: 1 };
}

export const multiplier = (s) => Math.min(TOSS.maxMult, 1 + Math.floor(s.combo / TOSS.comboStep));

function spawn(s) {
  const { rng } = s, lane = rng.int(0, TOSS.lanes.length - 1), fromLeft = rng.chance(0.5), roll = rng.next();
  const kind = roll < TOSS.odds.box ? 'box' : roll < TOSS.odds.box + TOSS.odds.chef ? 'chef' : 'rival';
  const progress = 1 - s.time / TOSS.time, speed = rng.range(...TOSS.speed) * (1 + progress * 0.8) * (kind === 'box' ? 1.6 : 1);
  const others = ANIMALS.map((_, i) => i).filter((i) => i !== s.animal);
  s.targets.push({
    id: s.nextId++, kind, lane, animal: kind === 'rival' ? rng.pick(others) : -1,
    x: fromLeft ? -40 : STAGE.w + 40, vx: fromLeft ? speed : -speed, rise: 0, hit: false, gone: 0,
  });
}

/** Throws a tomato at a point on the stage. Returns false while the arm is still recovering. */
export function throwAt(s, x, y) {
  if (s.over || s.cooldown > 0) return false;
  s.cooldown = TOSS.cooldown;
  s.throws++;
  s.shots.push({ x0: STAGE.throwX, y0: STAGE.throwY, x1: Math.max(0, Math.min(STAGE.w, x)), y1: Math.max(0, Math.min(STAGE.h, y)), t: 0 });
  return true;
}

function land(s, shot) {
  let best = null, bestD = Infinity;
  for (const t of s.targets) {
    if (t.hit || t.rise < 0.6) continue;
    const lane = TOSS.lanes[t.lane], d = Math.hypot(t.x - shot.x1, lane.y - 30 * lane.scale - shot.y1);
    if (d < TOSS.hitRadius * lane.scale && d < bestD) [best, bestD] = [t, d];
  }
  s.splats.push({ x: shot.x1, y: shot.y1, life: 1.2 });
  if (!best) {
    s.combo = 0;
    return;
  }
  best.hit = true;
  if (best.kind === 'chef') {
    s.score = Math.max(0, s.score + TOSS.points.chef);
    s.combo = 0;
    s.pops.push({ x: best.x, y: TOSS.lanes[best.lane].y - 60, text: `${TOSS.points.chef} Not the chef!`, life: 1 });
    return;
  }
  s.combo++;
  s.hits++;
  s.best = Math.max(s.best, s.combo);
  const gain = TOSS.points[best.kind] * multiplier(s);
  s.score += gain;
  s.pops.push({ x: best.x, y: TOSS.lanes[best.lane].y - 60, text: `+${gain}`, life: 1 });
}

export function stepToss(s, dt) {
  if (s.over) return;
  s.time = Math.max(0, s.time - dt);
  s.cooldown = Math.max(0, s.cooldown - dt);
  if ((s.spawnIn -= dt) <= 0) {
    spawn(s);
    const k = 1 - s.time / TOSS.time;
    s.spawnIn = TOSS.spawn[0] + (TOSS.spawn[1] - TOSS.spawn[0]) * k;
  }
  for (const t of s.targets) {
    t.x += t.vx * dt;
    t.rise = t.hit ? Math.max(0, t.rise - dt * 4) : Math.min(1, t.rise + dt * 4);
    if (t.hit) t.gone += dt;
  }
  s.targets = s.targets.filter((t) => t.x > -80 && t.x < STAGE.w + 80 && !(t.hit && t.gone > 0.3));
  for (const shot of s.shots) if ((shot.t += dt / TOSS.flight) >= 1) land(s, shot);
  s.shots = s.shots.filter((shot) => shot.t < 1);
  for (const list of [s.splats, s.pops]) for (const p of list) p.life -= dt;
  s.splats = s.splats.filter((p) => p.life > 0);
  s.pops = s.pops.filter((p) => p.life > 0);
  if (s.time <= 0) s.over = true;
}
