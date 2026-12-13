/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The after-match summary: damage dealt and taken, healing, splats, how long you lasted, your
// favourite food, a short timeline of what happened, and one tip about what to try next.
// It only listens to the match's events (it never changes the rules), and it's plain text only.
import { FOODS, START_FOOD } from '../items/foods.js';
import { ULTS } from '../fighters/skills.js';
import { nameOf } from './text.js';
import { keyOf } from '../shared/options.js';

const MOMENTS = 9; // the most timeline lines kept
const PICKUPS_SHOWN = 2; // only the first couple of food pickups make the timeline

export const createStats = () => ({
  dealt: 0, taken: 0, byAnts: 0, healed: 0, hits: 0, attacks: 0, splats: 0, downs: 0, ults: 0,
  foods: {}, picked: 0, upgraded: false, landedAt: -1, outAt: -1, firstHit: false, moments: [],
});

const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const moment = (s, t, text) => { if (s.moments.length < MOMENTS) s.moments.push({ t, text }); };

/** Counts the viewer's share of this frame's events. */
export function trackStats(s, world, events, viewerId) {
  const t = world.time, who = (id) => nameOf(world, id, viewerId);
  for (const e of events) {
    switch (e.type) {
      case 'hit':
        if (e.by === viewerId && e.id !== viewerId) {
          s.dealt += e.amount;
          s.hits++;
          if (!s.firstHit) {
            s.firstHit = true;
            moment(s, t, `First hit, on ${who(e.id)}`);
          }
        } else if (e.id === viewerId) {
          s.taken += e.amount;
          if (e.by < 0) s.byAnts += e.amount;
        }
        break;
      case 'throw': case 'swing':
        if (e.id === viewerId) {
          s.attacks++;
          s.foods[e.food] = (s.foods[e.food] || 0) + 1;
        }
        break;
      case 'healed': if (e.id === viewerId) s.healed += e.amount; break;
      case 'touchdown': if (e.id === viewerId) { s.landedAt = t; moment(s, t, 'Landed'); } break;
      case 'pickup':
        if (e.id === viewerId && e.food) {
          if (e.food !== START_FOOD) s.upgraded = true;
          if (s.picked++ < PICKUPS_SHOWN) moment(s, t, `Picked up ${FOODS[e.food].name.toLowerCase()}`);
        }
        break;
      case 'ult':
        if (e.id === viewerId && s.ults++ === 0) moment(s, t, `First ultimate: ${ULTS[e.ult]?.name ?? 'ultimate'}`);
        break;
      case 'down':
        if (e.by === viewerId && e.id !== viewerId) { s.downs++; moment(s, t, `Knocked down ${who(e.id)}`); }
        if (e.id === viewerId) moment(s, t, e.by >= 0 ? `Knocked down by ${who(e.by)}` : 'Knocked down by the ants');
        break;
      case 'revived': if (e.id === viewerId) moment(s, t, `${who(e.by)} got you back up`); break;
      case 'recalled': if (e.id === viewerId) { s.outAt = -1; moment(s, t, 'Cooked back in at a kitchen'); } break;
      case 'ko':
        if (e.by === viewerId && e.id !== viewerId) { s.splats++; moment(s, t, `Splatted ${who(e.id)}${e.cause ? ` with ${e.cause.toLowerCase()}` : ''}`); }
        if (e.id === viewerId) {
          s.outAt = t;
          moment(s, t, e.by >= 0 ? `Splatted by ${who(e.by)}${e.cause ? ` with ${e.cause.toLowerCase()}` : ''}` : 'Carried off by the ants');
        }
        break;
      default: break;
    }
  }
}

/** One thing to try next time, picked from how the match went. */
export function matchTip(s, me) {
  if (me.place === 1) return 'Nice win! Try a harder CPU difficulty, another role, or Squads.';
  if (s.byAnts > s.taken * 0.4 || (me.koBy < 0 && s.outAt >= 0)) return 'The ants did most of the damage: when the arrow shows up, head for the safe zone early.';
  if (!s.upgraded) return `You only had dinner rolls: walk over better food to pick it up (${keyOf('grab')} swaps when both slots are full). Buildings always have some inside.`;
  if (s.taken > 120 && s.healed < s.taken * 0.15) return `You hardly healed: step out of the fight and press ${keyOf('eat')} to eat the food you're holding.`;
  if (s.dealt < 60) return 'Hits from high ground land harder, and tall grass hides you until rivals are close: pick your fights.';
  return 'Melee food lunges and knocks thrown food back; two of the same melee food lets you dual wield and backstab.';
}

/** The numbers for the summary boxes: [label, value] pairs. */
export function summaryStats(s, world, me) {
  const end = s.outAt >= 0 ? s.outAt : world.time, lasted = Math.max(0, end - Math.max(0, s.landedAt));
  const fav = Object.entries(s.foods).sort((a, b) => b[1] - a[1])[0];
  return [
    ['Place', `#${me.place || 1}`],
    ['Splats', String(s.splats)],
    ['Damage dealt', String(Math.round(s.dealt))],
    ['Damage taken', String(Math.round(s.taken))],
    ['Healed', String(Math.round(s.healed))],
    ['Lasted', clock(lasted)],
    ['Favourite food', fav ? FOODS[fav[0]].name : '–'],
    ['Hits landed', String(s.hits)],
  ];
}

/** Timeline lines: "1:42  Splatted Tarsier". */
export const timeline = (s) => s.moments.map((m) => [clock(m.t), m.text]);
