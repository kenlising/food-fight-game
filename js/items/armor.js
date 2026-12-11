/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Armor: one helmet, one vest and one pair of shoes, so at most 3 pieces. Each piece
// blocks part of every hit and wears down as it does; at zero it breaks. Each slot
// also has its own perk. The chef (world/chef.js) upgrades pieces to level 3.
import { emit } from '../core/events.js';

export const ARMOR_SLOTS = ['head', 'body', 'feet'];
export const MAX_LEVEL = 3;

// Per level: block = share of each hit stopped, toughness = how much damage it can block
// before breaking, stun/speed = perk multipliers.
export const ARMOR = {
  head: {
    name: 'Melon helmet', perk: 'Shorter dizzy spells', color: '#3a8a2a',
    levels: [{ block: 0.08, stun: 0.85, toughness: 20 }, { block: 0.12, stun: 0.72, toughness: 30 }, { block: 0.16, stun: 0.6, toughness: 45 }],
  },
  body: {
    name: 'Waffle vest', perk: 'Blocks the most', color: '#e8b04a',
    levels: [{ block: 0.12, toughness: 30 }, { block: 0.18, toughness: 45 }, { block: 0.24, toughness: 60 }],
  },
  feet: {
    name: 'Bread loafers', perk: 'Faster feet', color: '#c98a3a',
    levels: [{ block: 0.06, speed: 1.03, toughness: 15 }, { block: 0.09, speed: 1.06, toughness: 25 }, { block: 0.12, speed: 1.09, toughness: 35 }],
  },
};

export const levelStats = (p) => ARMOR[p.slot].levels[p.level - 1];
export const emptyArmor = () => ({ head: null, body: null, feet: null });
export const armorPieces = (f) => ARMOR_SLOTS.map((s) => f.armor?.[s]).filter(Boolean);

export function createArmor(slot, level = 1) {
  const max = ARMOR[slot].levels[level - 1].toughness;
  return { slot, level, dur: max, max };
}

/** Higher level always wins; at the same level, the less worn piece. */
const armorValue = (p) => p.level + (p.dur / p.max) * 0.99;

/** Would this fighter swap in that piece? (Its slot is empty, or the piece is better.) */
export const wantsArmor = (f, piece) => !f.armor[piece.slot] || armorValue(piece) > armorValue(f.armor[piece.slot]);

/** Multiplies one perk (stun, speed) across the pieces being worn. */
export function armorMul(f, key) {
  let m = 1;
  for (const p of armorPieces(f)) m *= levelStats(p)[key] ?? 1;
  return m;
}

/** Each piece stops its share of a hit and wears down by what it stopped. Returns what gets through. */
export function absorbWithArmor(world, f, amount) {
  let left = amount;
  for (const slot of ARMOR_SLOTS) {
    const p = f.armor[slot];
    if (!p) continue;
    const blocked = Math.min(p.dur, left * levelStats(p).block);
    p.dur -= blocked;
    left -= blocked;
    if (p.dur <= 0.01) {
      f.armor[slot] = null;
      emit(world, 'armorBreak', { id: f.id, x: f.x, y: f.y, slot });
    }
  }
  return left;
}

/** The piece the chef would work on: lowest level first, then the most worn. Null if nothing to do. */
export function upgradeTarget(f) {
  const pieces = armorPieces(f).filter((p) => p.level < MAX_LEVEL || p.dur < p.max);
  pieces.sort((a, b) => a.level - b.level || a.dur / a.max - b.dur / b.max);
  return pieces[0] || null;
}

/** Raises a piece one level (if it can go higher) and repairs it fully. */
export function upgradePiece(p) {
  p.level = Math.min(MAX_LEVEL, p.level + 1);
  p.max = levelStats(p).toughness;
  p.dur = p.max;
}
