/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Each animal's skill (on a cooldown) and ultimate (charged by fighting), based on
// what the real animal can do or stands for. use() does it and returns true if it
// happened; botWants() tells CPUs when it's a good moment. Charges and leaps are
// "motions" that move the animal for a short time instead of normal walking.
import { ULT, FIGHTER } from '../core/config.js';
import { emit } from '../core/events.js';
import { angleDiff, clamp, distXY } from '../shared/math.js';
import { FOOD_POOL } from '../items/foods.js';
import { createWeapon, autoSelect } from '../items/inventory.js';
import { lineOfSight, pushOutOfSolids } from '../world/map.js';
import { addHazard, addMud } from '../world/hazards.js';
import { keepOffCliffs } from '../world/terrain.js';
import { hurt, blast } from './combat.js';
import { isBusy, isFoe, knock } from './fighter.js';
import { applyStatus, STATUSES } from './status.js';

const others = (world, f) => world.fighters.filter((t) => t.alive && !t.air && isFoe(f, t));
/** You and your standing teammates within range (knocked-down ones need a revive instead). */
const friendsAt = (world, f, x, y, range) => world.fighters.filter((t) => t.alive && !t.air && !t.downed && !isFoe(f, t) && distXY(t.x, t.y, x, y) <= range);
const friendsNear = (world, f, range) => friendsAt(world, f, f.x, f.y, range);

/** Rivals within range, nearest first, optionally only inside a cone in front. */
function rivalsNear(world, f, range, arc = Math.PI) {
  return others(world, f)
    .map((t) => ({ t, d: distXY(t.x, t.y, f.x, f.y) }))
    .filter(({ t, d }) => d <= range + t.r && Math.abs(angleDiff(Math.atan2(t.y - f.y, t.x - f.x), f.angle)) <= arc)
    .sort((a, b) => a.d - b.d)
    .map(({ t }) => t);
}

/** Starts a straight-line run (a charge, or a roll that leaves mud). */
function startRoll(f, opts) {
  f.motion = { kind: 'roll', dx: Math.cos(f.angle), dy: Math.sin(f.angle), hit: [], mudTimer: 0, ...opts };
}

/** Starts a leap toward the aim point (over everything). land: blast on landing, or null. */
function startLeap(world, f, range, time, land) {
  const d = clamp(f.aimDist, 60, range);
  const toX = clamp(f.x + Math.cos(f.angle) * d, f.r, world.size - f.r), toY = clamp(f.y + Math.sin(f.angle) * d, f.r, world.size - f.r);
  f.motion = { kind: 'leap', t: 0, time, fromX: f.x, fromY: f.y, toX, toY, land };
}

/** Fixes up held food and digs out a fresh one for an empty slot. */
function forage(world, f, repair, tier = 'good') {
  f.slots = f.slots.map((w) => (w ? { ...w, dur: Math.min(w.max, w.dur + w.max * repair) } : createWeapon(world.rng.pick(FOOD_POOL), tier)));
  autoSelect(f);
}

export const SKILLS = {
  // ---- Philippine eagle ----
  talondive: {
    name: 'Talon dive', cooldown: 9, range: 280, time: 0.34, radius: 72, damage: 22, stun: 0.4,
    desc: 'Swoops to where you aim, over everything, and strikes talons-first.',
    use(world, f) {
      startLeap(world, f, this.range, this.time, { radius: this.radius, damage: this.damage, stun: this.stun, name: this.name });
      return true;
    },
    botWants: (world, f, t, d) => t && d > 100 && d < 270,
  },
  // ---- Philippine crocodile ----
  ambush: {
    name: 'Ambush', cooldown: 13, time: 3,
    desc: 'Sinks out of sight like a croc in a river: unseen, with harder hits, for 3 seconds.',
    use(world, f) {
      applyStatus(f, 'invisible', this.time);
      applyStatus(f, 'power', this.time);
      return true;
    },
    botWants: (world, f, t, d) => t && d > 150 && d < 400,
  },
  // ---- Tamaraw ----
  horncharge: {
    name: 'Horn charge', cooldown: 9, time: 0.45, speed: 620, damage: 22, force: 560, stun: 0.5,
    desc: 'Lowers its V-shaped horns and charges, tossing anyone in the way.',
    use(world, f) {
      startRoll(f, { time: this.time, speed: this.speed, damage: this.damage, force: this.force, stun: this.stun, push: 'forward', name: this.name });
      return true;
    },
    botWants: (world, f, t, d) => t && d < 220,
  },
  // ---- Philippine pangolin ----
  curl: {
    name: 'Curl up', cooldown: 12, time: 4, amount: 60,
    desc: 'Rolls into a ball of tough keratin scales that soaks the next 156 damage.',
    use(world, f) {
      applyStatus(f, 'shield', this.time, this.amount);
      return true;
    },
    botWants: (world, f, t) => t && f.flash > 0,
  },
  // ---- Philippine tarsier ----
  bigleap: {
    name: 'Big leap', cooldown: 8, range: 420, time: 0.4,
    desc: 'Leaps many times its own body length, clean over walls and rivals.',
    use(world, f) {
      startLeap(world, f, this.range, this.time, null);
      return true;
    },
    botWants: (world, f, t) => t && f.hp < f.maxHp * 0.45,
  },
  // ---- Philippine mouse-deer ----
  hide: {
    name: 'Hide in the brush', cooldown: 13, time: 3.5,
    desc: 'Slips away unseen and extra quick, like the clever pilandok. Attacking gives you away.',
    use(world, f) {
      applyStatus(f, 'invisible', this.time);
      applyStatus(f, 'speed', this.time);
      return true;
    },
    botWants: (world, f, t) => t && f.hp < f.maxHp * 0.5,
  },
  // ---- Carabao ----
  wallow: {
    name: 'Mud wallow', cooldown: 10, time: 0.5, speed: 540, force: 380, heal: 8,
    desc: 'Rolls through the mud to cool off (+21 health), bowling rivals aside and leaving slowing mud.',
    use(world, f) {
      f.hp = Math.min(f.maxHp, f.hp + this.heal * FIGHTER.hpScale);
      startRoll(f, { time: this.time, speed: this.speed, force: this.force, mud: true, push: 'side', name: this.name });
      return true;
    },
    botWants: (world, f, t, d) => (t && d < 200) || f.hp < f.maxHp * 0.35,
  },
  // ---- Palawan binturong ----
  figforage: {
    name: 'Fig forage', cooldown: 14,
    desc: 'Forages like a fruit-loving binturong: patches held food up by half, and fills an empty slot.',
    use(world, f) {
      forage(world, f, 0.5);
      return true;
    },
    botWants: (world, f) => f.slots.some((w) => !w || w.dur / w.max < 0.4),
  },
  // ---- Philippine cockatoo ----
  screech: {
    name: 'Loud screech', cooldown: 9, range: 160, arc: 0.8, damage: 8, force: 480, stun: 0.8,
    desc: 'A harsh cockatoo screech: knocks back and dazes everyone in front of you.',
    use(world, f) {
      for (const t of rivalsNear(world, f, this.range, this.arc)) {
        const d = distXY(t.x, t.y, f.x, f.y) || 1;
        hurt(world, t, this.damage, f, this.name);
        knock(t, (t.x - f.x) / d, (t.y - f.y) / d, this.force);
        applyStatus(t, 'stun', this.stun, 0, f.id);
      }
      return true;
    },
    botWants: (world, f, t, d) => t && d < 150,
  },
  // ---- Visayan warty pig ----
  tusktoss: {
    name: 'Tusk toss', cooldown: 10, radius: 130, damage: 20, force: 520, stun: 0.6,
    desc: 'Swings its head and tusks: damages, tosses and dazes everyone close.',
    use(world, f) {
      blast(world, f, f.x, f.y, this.radius, this.damage, this.force, this.name, (t) => applyStatus(t, 'stun', this.stun, 0, f.id));
      return true;
    },
    botWants: (world, f, t, d) => t && d < 120,
  },
  // ---- Philippine flying lemur ----
  glide: {
    name: 'Glide', cooldown: 9, range: 600, time: 0.7,
    desc: 'Spreads its skin membrane and glides far, over walls and rivals.',
    use(world, f) {
      startLeap(world, f, this.range, this.time, null);
      return true;
    },
    botWants: (world, f, t) => t && f.hp < f.maxHp * 0.45,
  },
  // ---- Rufous hornbill ----
  clockcall: {
    name: 'Mountain clock call', cooldown: 16, time: 5, heal: 2,
    desc: 'Calls out like clockwork: shakes off every bad effect and heals 26 over 5 seconds.',
    use(world, f) {
      for (const name in f.status) if (!STATUSES[name].good) delete f.status[name];
      applyStatus(f, 'regen', this.time, this.heal);
      return true;
    },
    botWants: (world, f) => f.hp < f.maxHp * 0.6 || Object.keys(f.status).some((n) => !STATUSES[n].good),
  },
  // ---- Golden-crowned flying fox ----
  figdrop: {
    name: 'Fig drop', cooldown: 13, range: 320, radius: 150, heal: 20,
    desc: 'Drops ripe figs where you aim: +52 health for you or any teammate near the spot.',
    use(world, f) {
      const d = f.human ? clamp(f.aimDist, 0, this.range) : 0; // CPUs drop them on themselves and whoever is close
      const x = clamp(f.x + Math.cos(f.angle) * d, 0, world.size), y = clamp(f.y + Math.sin(f.angle) * d, 0, world.size);
      emit(world, 'boom', { x, y, r: this.radius * 0.5, food: 'smoothie' });
      for (const t of friendsAt(world, f, x, y, this.radius)) t.hp = Math.min(t.maxHp, t.hp + this.heal * FIGHTER.hpScale);
      return true;
    },
    botWants: (world, f) => friendsNear(world, f, 150).some((t) => t.hp < t.maxHp * 0.7),
  },
  // ---- Philippine leopard cat ----
  pounce: {
    name: 'Pounce', cooldown: 9, range: 300, time: 0.3, radius: 58, damage: 24, stun: 0.35,
    desc: 'Springs onto the rival nearest your aim and lands claws-first. With nobody close, leaps to where you aim.',
    use(world, f) {
      const ax = f.x + Math.cos(f.angle) * f.aimDist, ay = f.y + Math.sin(f.angle) * f.aimDist;
      const t = rivalsNear(world, f, this.range).filter((r) => lineOfSight(world, f.x, f.y, r.x, r.y))
        .sort((a, b) => distXY(a.x, a.y, ax, ay) - distXY(b.x, b.y, ax, ay))[0];
      const land = { radius: this.radius, damage: this.damage, stun: this.stun, name: this.name };
      if (!t) { startLeap(world, f, this.range, this.time, land); return true; }
      const d = distXY(t.x, t.y, f.x, f.y) || 1, gap = (f.r + t.r) * 0.6;
      f.angle = Math.atan2(t.y - f.y, t.x - f.x);
      f.motion = { kind: 'leap', t: 0, time: this.time, fromX: f.x, fromY: f.y, toX: t.x - ((t.x - f.x) / d) * gap, toY: t.y - ((t.y - f.y) / d) * gap, land };
      return true;
    },
    botWants: (world, f, t, d) => t && d > 90 && d < 290,
  },
  // ---- Hawksbill sea turtle ----
  tidewave: {
    name: 'Tide wave', cooldown: 10, range: 210, arc: 0.75, damage: 10, force: 480, slow: 1.5,
    desc: 'Sweeps its big front flippers: a wave that shoves rivals in front away and slows them.',
    use(world, f) {
      emit(world, 'boom', { x: f.x + Math.cos(f.angle) * 100, y: f.y + Math.sin(f.angle) * 100, r: 100, food: 'soda' });
      for (const t of rivalsNear(world, f, this.range, this.arc)) {
        const d = distXY(t.x, t.y, f.x, f.y) || 1;
        hurt(world, t, this.damage, f, this.name);
        knock(t, (t.x - f.x) / d, (t.y - f.y) / d, this.force);
        applyStatus(t, 'slow', this.slow);
      }
      return true;
    },
    botWants: (world, f, t, d) => t && d < 190,
  },
  // ---- Palawan peacock-pheasant ----
  forestdash: {
    name: 'Forest-floor dash', cooldown: 9, time: 0.35, speed: 720, force: 260, boost: 3,
    desc: 'Darts off along the forest floor, running rather than flying, then stays quick for 3 seconds.',
    use(world, f) {
      applyStatus(f, 'speed', this.boost);
      startRoll(f, { time: this.time, speed: this.speed, force: this.force, push: 'side', name: this.name });
      return true;
    },
    botWants: (world, f, t, d) => t && (f.hp < f.maxHp * 0.45 || (d > 220 && d < 480)),
  },
  // ---- Luzon bleeding-heart dove ----
  gentlecoo: {
    name: 'Gentle coo', cooldown: 13, radius: 240, heal: 10,
    desc: 'A soft, calming coo: you and teammates nearby shake off every bad effect and get +26 health.',
    use(world, f) {
      for (const t of friendsNear(world, f, this.radius)) {
        for (const name in t.status) if (!STATUSES[name].good) delete t.status[name];
        t.hp = Math.min(t.maxHp, t.hp + this.heal * FIGHTER.hpScale);
      }
      return true;
    },
    botWants: (world, f) => friendsNear(world, f, 240).some((t) => t.hp < t.maxHp * 0.7 || Object.keys(t.status).some((n) => !STATUSES[n].good)),
  },
  // ---- Red junglefowl ----
  spurkick: {
    name: 'Spur kick', cooldown: 7, range: 170, time: 0.24, radius: 70, damage: 20, stun: 0.3,
    desc: 'Flutters up and kicks with the sharp spurs on its legs, landing where you aim.',
    use(world, f) {
      startLeap(world, f, this.range, this.time, { radius: this.radius, damage: this.damage, stun: this.stun, name: this.name });
      return true;
    },
    botWants: (world, f, t, d) => t && d > 50 && d < 170,
  },
  // ---- Dugong ----
  seagrass: {
    name: 'Seagrass snack', cooldown: 18, time: 5, heal: 4, shield: 18,
    desc: 'Grazes like a sea cow on seagrass: heals 52 over 5 seconds behind a 47-damage shield of blubber.',
    use(world, f) {
      applyStatus(f, 'regen', this.time, this.heal);
      applyStatus(f, 'shield', this.time, this.shield);
      return true;
    },
    botWants: (world, f, t) => f.hp < f.maxHp * 0.65 || (t && f.flash > 0),
  },
  // ---- Visayan spotted deer ----
  bound: {
    name: 'Bound away', cooldown: 8, range: 400, time: 0.4, hide: 1.5,
    desc: 'Bounds far over everything, then slips out of sight for a moment into the forest edge.',
    use(world, f) {
      startLeap(world, f, this.range, this.time, null);
      applyStatus(f, 'invisible', this.hide);
      return true;
    },
    botWants: (world, f, t) => t && f.hp < f.maxHp * 0.45,
  },
};

// Ultimates charge up from 0 to ULT.charge (see core/config.js) and empty when used.
export const ULTS = {
  haringibon: {
    name: 'Haring Ibon', time: 7,
    desc: 'King of the birds: 7 seconds of eagle eyes (see hidden rivals and every rival nearby on the minimap) with harder, faster attacks.',
    use(world, f) {
      for (const s of ['keen', 'power', 'rapid']) applyStatus(f, s, this.time);
      return true;
    },
    botWants: (world, f, t) => Boolean(t),
  },
  deathroll: {
    name: 'Death roll', range: 150, damage: 38, stun: 1.1,
    desc: 'Lunges at the nearest rival in front, clamps on and spins: 38 damage and a long daze.',
    use(world, f) {
      const t = rivalsNear(world, f, this.range, 0.9).find((r) => lineOfSight(world, f.x, f.y, r.x, r.y));
      if (!t) return false;
      const d = distXY(t.x, t.y, f.x, f.y) || 1, gap = f.r + t.r;
      f.x = t.x - ((t.x - f.x) / d) * gap; // lunge up to the rival
      f.y = t.y - ((t.y - f.y) / d) * gap;
      pushOutOfSolids(world, f);
      hurt(world, t, this.damage, f, this.name);
      applyStatus(t, 'stun', this.stun, 0, f.id);
      knock(t, Math.cos(f.angle + Math.PI / 2), Math.sin(f.angle + Math.PI / 2), 260);
      return true;
    },
    botWants: (world, f, t, d) => t && d < 160,
  },
  mindoropride: {
    name: "Mindoro's pride", time: 6,
    desc: 'The wild heart of Mindoro: 6 seconds big, fast, and impossible to stop, push or daze.',
    use(world, f) {
      for (const s of ['unstoppable', 'giant', 'speed']) applyStatus(f, s, this.time);
      return true;
    },
    botWants: (world, f, t, d) => t && d < 300,
  },
  antfeast: {
    name: 'Ant feast', time: 10, heal: 6,
    desc: 'Pangolins eat ants! For 10 seconds the marching ants can’t hurt you, and you heal while among them.',
    use(world, f) {
      applyStatus(f, 'antproof', this.time, this.heal);
      return true;
    },
    botWants: (world, f) => f.stormTimer > 0 || world.ring.shrinking,
  },
  ultrasound: {
    name: 'Ultrasound', radius: 340, damage: 15, stun: 1.4, reveal: 6,
    desc: 'A call too high for anyone to hear coming: dazes every rival nearby and keeps them from hiding.',
    use(world, f) {
      for (const t of rivalsNear(world, f, this.radius)) {
        hurt(world, t, this.damage, f, this.name);
        applyStatus(t, 'stun', this.stun, 0, f.id);
        applyStatus(t, 'stinky', this.reveal);
      }
      return true;
    },
    botWants: (world, f, t, d) => t && d < 250,
  },
  pilandoktrick: {
    name: "Pilandok's trick", range: 600, stun: 1.5,
    desc: 'Like the trickster of Maranao tales: swaps places with the rival nearest your aim, leaving them dazed.',
    use(world, f) {
      const ax = f.x + Math.cos(f.angle) * f.aimDist, ay = f.y + Math.sin(f.angle) * f.aimDist;
      const t = rivalsNear(world, f, this.range).sort((a, b) => distXY(a.x, a.y, ax, ay) - distXY(b.x, b.y, ax, ay))[0];
      if (!t) return false;
      const from = { x: f.x, y: f.y };
      [f.x, f.y, t.x, t.y] = [t.x, t.y, from.x, from.y];
      applyStatus(t, 'stun', this.stun, 0, f.id);
      emit(world, 'teleport', { id: f.id, fromX: from.x, fromY: from.y, x: f.x, y: f.y });
      emit(world, 'swapped', { id: t.id, by: f.id, fromX: f.x, fromY: f.y, x: t.x, y: t.y }); // so the rival knows what just moved them
      return true;
    },
    botWants: (world, f, t, d) => t && d < 450,
  },
  harvest: {
    name: 'Harvest time', heal: 20, regen: 5,
    desc: 'The hard-working carabao brings in the harvest: +52 health, healing over time, half-repaired food and fresh food for empty slots.',
    use(world, f) {
      f.hp = Math.min(f.maxHp, f.hp + this.heal * FIGHTER.hpScale);
      applyStatus(f, 'regen', this.regen, 3);
      forage(world, f, 0.5);
      return true;
    },
    botWants: (world, f) => f.hp < f.maxHp * 0.5,
  },
  flockcall: {
    name: 'Flock call', radius: 380, damage: 22, blast: 50,
    desc: 'Calls in the flock: cockatoos dive-bomb every rival nearby.',
    use(world, f) {
      const targets = rivalsNear(world, f, this.radius);
      if (!targets.length) return false;
      for (const t of targets) {
        emit(world, 'boom', { x: t.x, y: t.y, r: this.blast, food: 'kernel' });
        blast(world, f, t.x, t.y, this.blast, this.damage, 260, this.name);
      }
      return true;
    },
    botWants: (world, f, t, d) => t && d < 360,
  },
  maneup: {
    name: 'Mane up', time: 6, shield: 40,
    desc: 'Bristles its breeding-season mane: 6 seconds big (and hitting harder) with a 104-damage shield.',
    use(world, f) {
      applyStatus(f, 'giant', this.time);
      applyStatus(f, 'shield', this.time, this.shield);
      return true;
    },
    botWants: (world, f, t, d) => t && d < 300,
  },
  glideraid: {
    name: 'Gliding raid', range: 650, time: 0.75, radius: 110, damage: 34, stun: 0.8,
    desc: 'A long, silent glide that ends in a crash landing: damages and dazes everyone around.',
    use(world, f) {
      startLeap(world, f, this.range, this.time, { radius: this.radius, damage: this.damage, stun: this.stun, name: this.name });
      return true;
    },
    botWants: (world, f, t, d) => t && d > 120 && d < 600,
  },
  sealednest: {
    name: 'Sealed nest', time: 6, shield: 50, heal: 3,
    desc: 'Seals itself in like a nesting hornbill: a 130-damage shield and healing for 6 seconds.',
    use(world, f) {
      applyStatus(f, 'shield', this.time, this.shield);
      applyStatus(f, 'regen', this.time, this.heal);
      return true;
    },
    botWants: (world, f, t) => t && f.hp < f.maxHp * 0.5,
  },
  popcornmusk: {
    name: 'Popcorn musk',
    desc: 'Binturongs really do smell like buttered popcorn! Leaves a cloud that weakens, slows and reveals rivals inside.',
    use(world, f) {
      addHazard(world, 'musk', f.x, f.y, f.id);
      return true;
    },
    botWants: (world, f, t, d) => t && d < 160,
  },
  colonyroost: {
    name: 'Colony roost', radius: 280, time: 6, heal: 4, shield: 30,
    desc: 'Calls the whole roost in: you and teammates nearby heal over 6 seconds behind a 78-damage shield of wings.',
    use(world, f) {
      for (const t of friendsNear(world, f, this.radius)) {
        applyStatus(t, 'regen', this.time, this.heal);
        applyStatus(t, 'shield', this.time, this.shield);
      }
      return true;
    },
    botWants: (world, f, t) => (t && f.hp < f.maxHp * 0.6) || friendsNear(world, f, 280).some((m) => m.hp < m.maxHp * 0.5),
  },
  nightprowl: {
    name: 'Night prowl', time: 6, hide: 3,
    desc: 'Hunts like a cat at night: unseen for 3 seconds, and for 6 sees hidden rivals, runs fast and hits harder.',
    use(world, f) {
      applyStatus(f, 'invisible', this.hide);
      for (const s of ['keen', 'speed', 'power']) applyStatus(f, s, this.time);
      return true;
    },
    botWants: (world, f, t, d) => t && d < 380,
  },
  homebeach: {
    name: 'Home beach', time: 6, heal: 16, shield: 40,
    desc: 'Finds its way back to the beach where it hatched: +42 health, a 104-damage shell shield, and nothing can push or daze it for 6 seconds.',
    use(world, f) {
      f.hp = Math.min(f.maxHp, f.hp + this.heal * FIGHTER.hpScale);
      applyStatus(f, 'shield', this.time, this.shield);
      applyStatus(f, 'unstoppable', this.time);
      return true;
    },
    botWants: (world, f, t) => t && f.hp < f.maxHp * 0.55,
  },
  taildisplay: {
    name: 'Tail display', radius: 320, weak: 5, slow: 3, reveal: 6, time: 5,
    desc: 'Fans out its shining eyespot tail: rivals nearby are dazzled (weaker, slower, can’t hide) while you dash off quick.',
    use(world, f) {
      const targets = rivalsNear(world, f, this.radius);
      if (!targets.length) return false;
      emit(world, 'boom', { x: f.x, y: f.y, r: 120, food: 'candycane' });
      for (const t of targets) {
        applyStatus(t, 'weak', this.weak);
        applyStatus(t, 'slow', this.slow);
        applyStatus(t, 'stinky', this.reveal);
      }
      applyStatus(f, 'speed', this.time);
      return true;
    },
    botWants: (world, f, t, d) => t && d < 300,
  },
  groundcover: {
    name: 'Ground cover', radius: 280, hide: 3, time: 5, heal: 4,
    desc: 'Leads everyone into the undergrowth, as a forest-floor dove does: you and teammates nearby vanish for 3 seconds and heal for 5.',
    use(world, f) {
      for (const t of friendsNear(world, f, this.radius)) {
        applyStatus(t, 'invisible', this.hide);
        applyStatus(t, 'regen', this.time, this.heal);
      }
      return true;
    },
    botWants: (world, f, t) => (t && f.hp < f.maxHp * 0.5) || friendsNear(world, f, 280).some((m) => m.hp < m.maxHp * 0.4),
  },
  dawncrow: {
    name: 'Dawn crow', radius: 300, stun: 0.8, time: 6,
    desc: 'The loudest wake-up call in the forest: dazes every rival nearby, then 6 seconds of harder, faster attacks.',
    use(world, f) {
      for (const t of rivalsNear(world, f, this.radius)) applyStatus(t, 'stun', this.stun, 0, f.id);
      for (const s of ['power', 'rapid']) applyStatus(f, s, this.time);
      return true;
    },
    botWants: (world, f, t, d) => t && d < 260,
  },
  bodyslam: {
    name: 'Body slam', time: 0.6, speed: 560, damage: 28, force: 720, stun: 0.6, big: 6,
    desc: 'Grows big and rolls its whole weight forward like a dugong surfacing, flattening anyone in the way.',
    use(world, f) {
      applyStatus(f, 'giant', this.big);
      applyStatus(f, 'unstoppable', this.big);
      startRoll(f, { time: this.time, speed: this.speed, damage: this.damage, force: this.force, stun: this.stun, push: 'forward', name: this.name });
      return true;
    },
    botWants: (world, f, t, d) => t && d < 260,
  },
  herdrun: {
    name: 'Herd run', radius: 300, time: 6,
    desc: 'The herd bolts together: you and teammates nearby run fast and spot hidden rivals for 6 seconds.',
    use(world, f) {
      for (const t of friendsNear(world, f, this.radius)) for (const s of ['speed', 'keen']) applyStatus(t, s, this.time);
      return true;
    },
    botWants: (world, f, t, d) => t && (d < 450 || f.hp < f.maxHp * 0.4),
  },
};

export function useSkill(world, f) {
  if (f.skillCooldown > 0 || f.eating || isBusy(f)) return false;
  const skill = SKILLS[f.animal.skill];
  if (!skill.use(world, f)) return false;
  f.skillCooldown = skill.cooldown;
  emit(world, 'skill', { id: f.id, x: f.x, y: f.y, skill: f.animal.skill });
  return true;
}

export function useUlt(world, f) {
  if (f.ult < ULT.charge || f.eating || isBusy(f)) return false;
  if (!ULTS[f.animal.ult].use(world, f)) return false;
  f.ult = 0;
  emit(world, 'ult', { id: f.id, x: f.x, y: f.y, ult: f.animal.ult });
  return true;
}

/** Advances a charge, roll or leap. Returns true while one is happening (normal walking is skipped). */
export function updateMotion(world, f, dt) {
  const m = f.motion;
  if (!m) return false;
  if (m.kind === 'roll') {
    const ox = f.x, oy = f.y;
    f.x += m.dx * m.speed * dt;
    f.y += m.dy * m.speed * dt;
    keepOffCliffs(world, f, ox, oy);
    pushOutOfSolids(world, f);
    if (m.mud && (m.mudTimer -= dt) <= 0) {
      m.mudTimer = 0.07;
      addMud(world, f.x, f.y, f.id);
    }
    for (const t of others(world, f)) {
      if (m.hit.includes(t.id) || distXY(t.x, t.y, f.x, f.y) > t.r + f.r) continue;
      m.hit.push(t.id);
      if (m.damage) hurt(world, t, m.damage, f, m.name);
      if (m.stun) applyStatus(t, 'stun', m.stun, 0, f.id);
      if (m.push === 'forward') knock(t, m.dx, m.dy, m.force);
      else knock(t, -m.dy, m.dx, m.force * (angleDiff(Math.atan2(t.y - f.y, t.x - f.x), f.angle) > 0 ? 1 : -1));
    }
    if ((m.time -= dt) <= 0) f.motion = null;
    return true;
  }
  m.t = Math.min(1, m.t + dt / m.time);
  f.x = m.fromX + (m.toX - m.fromX) * m.t;
  f.y = m.fromY + (m.toY - m.fromY) * m.t;
  if (m.t >= 1) {
    f.motion = null;
    pushOutOfSolids(world, f);
    emit(world, 'land', { id: f.id, x: f.x, y: f.y });
    const l = m.land;
    if (l) blast(world, f, f.x, f.y, l.radius, l.damage, 300, l.name, (t) => applyStatus(t, 'stun', l.stun, 0, f.id));
  }
  return true;
}

/** How high a leaping animal is (0 to 1), for the renderers. */
export const leapHeight = (f) => (f.motion?.kind === 'leap' ? Math.sin(Math.PI * f.motion.t) : 0);
export const isRolling = (f) => f.motion?.kind === 'roll';
