/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The lobby before a match: your squad lined up, each animal turning in 3D with its role, skill and
// ultimate, a "Ready" tick popping in for each one, and a countdown to the drop. In solo it's you
// against the rest. Plain elements with text only (never HTML).
import { byId, el } from '../shared/dom.js';
import { ROLES } from '../fighters/roles.js';
import { SKILLS, ULTS } from '../fighters/skills.js';
import { THEMES } from '../world/themes.js';
import { MODES, DIFFICULTY } from '../core/config.js';
import { plural } from './text.js';

export const LOBBY = { base: 3.2, perMate: 0.7, firstReady: 0.35, readyGap: [0.45, 0.9] };

/** How long the lobby lasts before the drop: a little longer with more teammates to get ready. */
export const lobbyTime = (mates) => LOBBY.base + LOBBY.perMate * mates;

function card(f, isMe, isLead) {
  const canvas = el('canvas', { width: 260, height: 260, class: 'lobby-pic', 'aria-hidden': 'true' });
  const role = ROLES[f.animal.role];
  const node = el('li', { class: `lobby-card${isMe ? ' me' : ''}` }, [
    el('div', { class: 'lobby-tags' }, [isMe ? el('span', { class: 'tag you', text: 'YOU' }) : null, isLead ? el('span', { class: 'tag lead', text: '★ Leader' }) : null]),
    canvas,
    el('b', { class: 'lobby-name', text: f.name || f.animal.name }),
    el('span', { class: `role role-${f.animal.role}`, text: role.name }),
    el('p', { class: 'lobby-kit' }, [el('span', { text: `Skill: ${SKILLS[f.animal.skill].name}` }), el('span', { text: `Ultimate: ${ULTS[f.animal.ult].name}` })]),
    el('span', { class: 'lobby-ready', text: 'Ready' }),
  ]);
  return { node, canvas, animal: f.animal };
}

export function createLobby() {
  const team = byId('lobbyTeam');
  let cards = [], readyAt = [], total = 0;
  return {
    /** Fills the lobby for this match (world already made, viewer's id). Returns how long it lasts. */
    open(world, viewerId, rng = Math.random) {
      const me = world.fighters[viewerId], mates = world.fighters.filter((f) => f.team === me.team);
      const lead = world.squads?.[me.team]?.leader;
      const solo = mates.length === 1;
      cards = [me, ...mates.filter((f) => f !== me)].map((f) => card(f, f === me, !solo && f.id === lead));
      team.replaceChildren(...cards.map((c) => c.node));
      team.classList.toggle('solo', solo);
      readyAt = [];
      for (let i = 0; i < cards.length; i++) readyAt.push(i === 0 ? LOBBY.firstReady : readyAt[i - 1] + LOBBY.readyGap[0] + rng() * (LOBBY.readyGap[1] - LOBBY.readyGap[0]));
      total = Math.max(lobbyTime(mates.length - 1), readyAt[readyAt.length - 1] + 1.2);
      const rivals = world.teams - 1, theme = THEMES[world.theme];
      byId('lobbyMode').textContent = `${MODES[world.mode].label} · CPUs: ${DIFFICULTY[world.difficulty]?.label ?? world.difficulty}`;
      byId('lobbyMap').textContent = theme.name;
      byId('lobbyPlace').textContent = theme.place;
      byId('lobbyRivals').textContent = solo
        ? `${plural(rivals, 'rival')} ${rivals === 1 ? 'is' : 'are'} boarding the Fiesta Balloon. Last one standing wins!`
        : `Your squad of ${mates.length} against ${plural(rivals, 'other team')}. Stick together and revive each other!`;
      return total;
    },
    /** t: seconds since the lobby opened. Marks who's ready and shows the countdown. */
    update(t) {
      cards.forEach((c, i) => c.node.classList.toggle('ready', t >= readyAt[i]));
      const left = Math.max(0, Math.ceil(total - t));
      const allReady = t >= readyAt[readyAt.length - 1];
      const text = allReady ? `Dropping in ${left}…` : 'Getting ready…';
      const node = byId('lobbyCount');
      if (node.textContent !== text) node.textContent = text;
      return t >= total;
    },
    /** The cards' canvases and animals, for the 3D previews. */
    get pictures() { return cards; },
  };
}
