/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Every sentence the game shows about what happened. Kept in one place so
// wording is consistent, and plain text only (never HTML).
import { FOODS } from '../items/foods.js';
import { COMBOS } from '../items/combos.js';
import { boxById } from '../items/powerups.js';
import { SKILLS, ULTS } from '../fighters/skills.js';
import { STATUSES } from '../fighters/status.js';
import { ARMOR } from '../items/armor.js';

export const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

export function nameOf(world, id, viewerId) {
  const f = world.fighters[id];
  if (!f) return 'Someone';
  return id === viewerId ? 'You' : f.name || f.animal.name;
}

/** A kill-feed line for an event, or null if it isn't feed-worthy. */
export function feedLine(world, e, viewerId) {
  if (e.type === 'ko') {
    const victim = nameOf(world, e.id, viewerId);
    if (e.by < 0) return `${victim} got carried off by ants`;
    return `${nameOf(world, e.by, viewerId)} splatted ${victim}${e.cause ? ` with ${e.cause.toLowerCase()}` : ''}`;
  }
  if (e.type === 'down') {
    const victim = nameOf(world, e.id, viewerId);
    return e.by < 0 ? `${victim} went down to the ants` : `${nameOf(world, e.by, viewerId)} knocked down ${victim}`;
  }
  if (e.type === 'swapped' && (e.id === viewerId || e.by === viewerId)) return `${nameOf(world, e.by, viewerId)} swapped places with ${e.id === viewerId ? 'you' : nameOf(world, e.id, viewerId)}!`;
  if (e.type === 'revived') return `${nameOf(world, e.by, viewerId)} got ${nameOf(world, e.id, viewerId) === 'You' ? 'you' : nameOf(world, e.id, viewerId)} back up`;
  if (e.type === 'airdropIncoming') return 'Air delivery incoming! Best food inside (see the map)';
  if (e.type === 'ping' && e.kind === 'enemy' && e.id !== viewerId && world.fighters[viewerId]?.team === e.team) return `${nameOf(world, e.id, viewerId)}: rival spotted!`;
  // squad news, for your own team only
  const mine = world.fighters[viewerId]?.team === e.team;
  if (e.type === 'lead' && mine) return e.id === viewerId ? 'You lead the squad now' : `${nameOf(world, e.id, viewerId)} leads the squad`;
  if (e.type === 'solo' && mine) return `${nameOf(world, e.id, viewerId)} ${e.solo ? 'went solo' : 'rejoined the squad'}`;
  if (e.type === 'landingSpot' && mine) return `${nameOf(world, e.id, viewerId)} picked the landing spot`;
  if (e.type === 'cardTaken' && mine) return `${nameOf(world, e.id, viewerId)} picked up ${nameOf(world, e.of, viewerId) === 'You' ? 'your' : nameOf(world, e.of, viewerId) + "'s"} lunch card`;
  if (e.type === 'recalled' && mine) return `${nameOf(world, e.id, viewerId)} ${e.id === viewerId ? 'are' : 'is'} back in the fight!`;
  if (e.type === 'chefArrive') return 'The chef is in! Bring food to upgrade armor';
  if (e.type === 'chefLeave') return 'The chef packed up';
  if (e.type === 'secret' && e.id === viewerId) return e.what === 'burrow' ? 'You found a secret burrow!' : 'You found a secret passage!';
  return null;
}

/** A short floating label for an event, or null. */
export function floatLabel(e, viewerId) {
  switch (e.type) {
    case 'power': return boxById(e.box)?.label ?? null;
    case 'healed': return `+${Math.round(e.amount)}`;
    case 'down': return 'Knocked down!';
    case 'revived': return 'Back up!';
    case 'block': return 'Blocked!';
    case 'drink': return `${STATUSES[e.status]?.label ?? 'Gulp'}!`;
    case 'slip': return 'Slipped!';
    case 'armorUp': return e.id === viewerId ? `${ARMOR[e.slot].name} Lv ${e.level}` : null;
    case 'upgrade': return `${ARMOR[e.slot].name} Lv ${e.level}!`;
    case 'armorBreak': return `${ARMOR[e.slot].name} broke!`;
    case 'stick': return e.id === viewerId ? 'Sticky bomb on you!' : 'Stuck!';
    case 'skill': return SKILLS[e.skill]?.name ?? null;
    case 'ult': return `${ULTS[e.ult]?.name ?? 'Ultimate'}!`;
    case 'break': return e.id === viewerId ? `${FOODS[e.food].name} gone!` : null;
    case 'pickup': return e.id === viewerId && e.food ? (e.dual ? `Dual ${FOODS[e.food].name.toLowerCase()}!` : e.combo ? `Combo pair: ${COMBOS[e.combo].name}!` : FOODS[e.food].name) : null;
    case 'comboready': return e.id === viewerId ? `${COMBOS[e.combo]?.name ?? 'Combo'} ready!` : null;
    case 'combo': return `${COMBOS[e.combo].name}!`;
    case 'backstab': return 'Backstab!';
    case 'swapped': return e.id === viewerId ? 'Swapped by a trick!' : null;
    default: return null;
  }
}

export function resultText(world, viewerId) {
  const f = world.fighters[viewerId], splats = plural(f.kills, 'splat'), solo = world.teams === world.fighters.length;
  if (f.place === 1 && solo) return { title: 'Top banana!', body: `You're the last animal standing with ${splats}.` };
  if (f.place === 1) return { title: 'Your team wins!', body: `${f.alive ? 'You made it to the end' : 'Your teammates finished the job'}. You got ${splats}.` };
  const by = f.koBy >= 0
    ? `${nameOf(world, f.koBy, viewerId)} got you${f.koCause ? ` with ${f.koCause.toLowerCase()}` : ''}.`
    : 'The marching ants got you.';
  if (!solo) return { title: 'Team splatted!', body: `Your team placed #${f.place} of ${world.teams}. You got ${splats}. ${by}` };
  return { title: 'Splatted!', body: `You placed #${f.place} of ${world.fighters.length} with ${splats}. ${by}` };
}
