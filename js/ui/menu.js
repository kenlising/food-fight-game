/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Builds the main menu: animal picker, option buttons, the animal encyclopedia, and
// the role, food, armor and lunchbox guides. Everything is made with el(), so text is never treated as HTML.
import { el } from '../shared/dom.js';
import { iconCanvas } from '../shared/canvas.js';
import { ANIMALS } from '../fighters/animals.js';
import { SKILLS, ULTS } from '../fighters/skills.js';
import { ENCYCLOPEDIA } from '../fighters/encyclopedia.js';
import { ROLES, ROLE_IDS } from '../fighters/roles.js';
import { STATUSES } from '../fighters/status.js';
import { FOODS, FOOD_ROLES } from '../items/foods.js';
import { QUALITY, TIERS } from '../items/quality.js';
import { BOXES } from '../items/powerups.js';
import { ARMOR, ARMOR_SLOTS, MAX_LEVEL } from '../items/armor.js';
import { CHEF } from '../core/config.js';
import { drawAnimal, drawArmorIcon, drawChef, drawFoodIcon, drawLunchbox } from '../render2d/sprites.js';

const roleBadge = (id) => el('span', { class: `role role-${id}`, text: ROLES[id].name });

const markPressed = (buttons, active) => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === active)));

export function buildRoster(container, detail, selected, { onPick, onStart }) {
  const describe = (i) => {
    const a = ANIMALS[i], s = SKILLS[a.skill], u = ULTS[a.ult], info = ENCYCLOPEDIA[a.id];
    detail.replaceChildren(
      el('span', { class: 'info-title' }, [el('b', { text: info.title }), ` (${info.local}) `, roleBadge(a.role)]),
      el('span', { class: 'info-line' }, [el('b', { text: `Skill: ${s.name}. ` }), s.desc]),
      el('span', { class: 'info-line' }, [el('b', { text: `Ultimate: ${u.name}. ` }), u.desc]),
      el('span', { class: 'info-line' }, [el('b', { text: `${ROLES[a.role].name}: ` }), ROLES[a.role].desc]),
      el('span', { class: 'info-line fact' }, [el('b', { text: 'Did you know? ' }), info.facts[0]]),
    );
  };
  const buttons = ANIMALS.map((a, i) => el('button', {
    type: 'button', class: 'pick',
    onclick: () => { markPressed(buttons, i); describe(i); onPick(i); },
    ondblclick: onStart,
  }, [
    iconCanvas(60, (c, s) => drawAnimal(c, a, s / 2, s * 0.56, s * 0.3, Math.PI / 2)),
    el('b', { text: a.name }),
    roleBadge(a.role),
    el('small', { text: SKILLS[a.skill].name }),
    el('span', { class: 'st', text: `${a.hp} HP · speed ${a.speed}` }),
  ]));
  container.replaceChildren(...buttons);
  markPressed(buttons, selected);
  describe(selected);
}

/** A row of toggle buttons. options: [{ id, label, disabled, note }] */
export function buildChoice(container, options, selected, onPick) {
  const buttons = options.map((o, i) => {
    const b = el('button', { type: 'button', class: 'seg', onclick: () => { markPressed(buttons, i); onPick(o.id); } }, [o.label]);
    if (o.disabled) Object.assign(b, { disabled: true, title: o.note || '' });
    return b;
  });
  container.replaceChildren(...buttons);
  markPressed(buttons, Math.max(0, options.findIndex((o) => o.id === selected)));
}

export function foodStats(f) {
  const eat = `eat +${f.heal}`;
  if (f.kind === 'drink') {
    const effect = f.drink === 'fortune' ? 'random buff' : `${f.drink[1]}s ${STATUSES[f.drink[0]].label}`;
    return `${f.durability} ${f.durability === 1 ? 'use' : 'uses'} · ${effect} · ${eat}`;
  }
  if (f.kind === 'trap') return `${f.durability} traps · ${eat}`;
  const uses = f.kind === 'melee' ? 'swings' : 'uses', shots = f.pellets ? `${f.pellets} × ` : '';
  return `${shots}${f.damage}${f.blast ? ' blast' : ''} damage · ${f.durability} ${uses} · ${eat}`;
}

/** The food guide, grouped into melee, ranged and support, then the quality tiers. */
export function buildPantry(container) {
  const card = ([type, f]) => el('li', { class: 'food' }, [
    iconCanvas(44, (c, s) => drawFoodIcon(c, type, s / 2, s / 2 + 1, 13)),
    el('div', {}, [el('b', { text: f.name }), el('span', { text: f.desc }), el('em', { text: foodStats(f) })]),
  ]);
  const groups = Object.entries(FOOD_ROLES).flatMap(([role, r]) => [
    el('h4', { class: 'food-role', text: `${r.label}: ${r.desc}` }),
    el('ul', { class: 'foods' }, Object.entries(FOODS).filter(([, f]) => !f.natural && f.role === role).map(card)),
  ]);
  const tiers = TIERS.map((t) => el('li', { class: `tier tier-${t}`, text: `${QUALITY[t].label}: ${Math.round(QUALITY[t].power * 100)}% power, ${Math.round(QUALITY[t].durability * 100)}% durability` }));
  container.replaceChildren(...groups, el('ul', { class: 'tiers' }, tiers));
}

/** The role guide: what each role is good at, and which animals have it. */
export function buildRoles(container) {
  container.replaceChildren(el('ul', { class: 'roles' }, ROLE_IDS.map((id) => el('li', {}, [
    roleBadge(id),
    el('span', { text: ` ${ANIMALS.filter((a) => a.role === id).map((a) => a.name).join(' & ')}: ${ROLES[id].desc}` }),
  ]))));
}

/** The armor guide: each piece and its levels, then how the chef works. */
export function buildArmorGuide(container) {
  const pct = (x) => `${Math.round(x * 100)}%`;
  const pieces = ARMOR_SLOTS.map((slot) => {
    const a = ARMOR[slot], levels = a.levels.map((l, i) => `Lv ${i + 1}: blocks ${pct(l.block)}`).join(' · ');
    return el('li', {}, [
      iconCanvas(44, (c, s) => drawArmorIcon(c, slot, s / 2, s / 2, 13, MAX_LEVEL)),
      el('div', {}, [el('b', { text: a.name }), el('span', { text: `${a.perk}. ${levels}` })]),
    ]);
  });
  const chef = el('li', {}, [
    iconCanvas(44, (c, s) => drawChef(c, s * 0.4, s * 0.6, s * 0.22, 0)),
    el('div', {}, [el('b', { text: 'The chef' }), el('span', {
      text: `Turns up somewhere safe, shown as a white square on the minimap. Stand close and press grab (E) to hand over the food you're holding: the chef upgrades your lowest-level piece one level and repairs it. Only ${CHEF.uses} upgrades per visit, so be quick!`,
    })]),
  ]);
  container.replaceChildren(el('ul', { class: 'armor-guide' }, [...pieces, chef]));
}

const statusClass = (status) => `iucn-${status.toLowerCase().replace(/[^a-z]+/g, '-')}`;

/** The animal encyclopedia: what each animal really is, and some true facts. */
export function buildEncyclopedia(container) {
  const cards = ANIMALS.map((a) => {
    const info = ENCYCLOPEDIA[a.id];
    return el('li', { class: 'entry' }, [
      iconCanvas(64, (c, s) => drawAnimal(c, a, s / 2, s * 0.56, s * 0.3, Math.PI / 2)),
      el('div', {}, [
        el('b', { text: info.title }),
        el('span', { class: 'local', text: `${info.local} · ` }),
        el('i', { text: info.scientific }),
        el('span', { class: `iucn ${statusClass(info.status)}`, text: info.status }),
        el('p', { text: info.desc }),
        el('p', { class: 'home', text: `Home: ${info.home}` }),
        el('ul', {}, info.facts.map((f) => el('li', { text: f }))),
      ]),
    ]);
  });
  container.replaceChildren(
    el('p', { class: 'hint', text: 'Many of these animals are found nowhere else on Earth, and most are in danger of dying out. The labels show how threatened each one is (IUCN Red List).' }),
    el('ul', { class: 'encyclopedia' }, cards),
  );
}

export function buildBoxes(container) {
  const list = (good) => el('ul', { class: `boxes ${good ? 'good' : 'bad'}` }, BOXES.filter((b) => b.good === good).map((b) => el('li', { text: b.label })));
  container.replaceChildren(
    iconCanvas(40, (c, s) => drawLunchbox(c, s / 2, s / 2 + 2, 13)),
    el('div', {}, [el('b', { text: 'Buffs' }), list(true)]),
    el('div', {}, [el('b', { text: 'Debuffs' }), list(false)]),
  );
}
