/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Builds the main menu: animal picker, option buttons, the animal encyclopedia, and
// the role, food, armor and lunchbox guides. Everything is made with el(), so text is never treated as HTML.
import { el } from '../shared/dom.js';
import { iconCanvas, roundRect } from '../shared/canvas.js';
import { ANIMALS } from '../fighters/animals.js';
import { SKILLS, ULTS } from '../fighters/skills.js';
import { ENCYCLOPEDIA } from '../fighters/encyclopedia.js';
import { ROLES, ROLE_IDS } from '../fighters/roles.js';
import { STATUSES } from '../fighters/status.js';
import { FOODS, FOOD_ROLES } from '../items/foods.js';
import { COMBOS } from '../items/combos.js';
import { COMBO } from '../core/config.js';
import { QUALITY, TIERS } from '../items/quality.js';
import { BOXES } from '../items/powerups.js';
import { ARMOR, ARMOR_SLOTS, MAX_LEVEL } from '../items/armor.js';
import { CHEF, FIGHTER } from '../core/config.js';
import { maxHpOf } from '../fighters/fighter.js';
import { drawAnimal, drawArmorIcon, drawChef, drawFoodIcon, drawLunchbox } from '../render2d/sprites.js';

const roleBadge = (id) => el('span', { class: `role role-${id}`, text: ROLES[id].name });

const markPressed = (buttons, active) => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === active)));

export const RANDOM = 'random';
export const ROLE_TABS = ['all', 'assault', 'scout', 'tank', 'support'];

/** "A, B and C" */
const listNames = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/** The animals a role tab shows ('all' shows every one), as indexes into ANIMALS. */
export const animalsIn = (filter) => ANIMALS.map((a, i) => i).filter((i) => filter === 'all' || ANIMALS[i].role === filter);

/** The random card's picture: a die. */
const drawDie = (c, s) => {
  c.fillStyle = '#fff';
  c.strokeStyle = '#2a1a14';
  c.lineWidth = 3;
  roundRect(c, s * 0.22, s * 0.22, s * 0.56, s * 0.56, s * 0.12);
  c.fill();
  c.stroke();
  c.fillStyle = '#d8322a';
  for (const [x, y] of [[0.36, 0.36], [0.5, 0.5], [0.64, 0.64], [0.64, 0.36], [0.36, 0.64]]) {
    c.beginPath();
    c.arc(s * x, s * y, s * 0.05, 0, Math.PI * 2);
    c.fill();
  }
};

/**
 * The animal picker: role tabs (All, Assault, Scout, Tank, Support), the animals in that role,
 * and a Random card that picks a surprise animal from the tab each match.
 * selected is an animal index or RANDOM; filter is a ROLE_TABS id.
 */
export function buildRoster(tabs, container, detail, { selected, filter }, { onPick, onFilter, onStart }) {
  const describe = (pick) => {
    if (pick === RANDOM) {
      const role = filter === 'all' ? 'animal' : ROLES[filter].name;
      detail.replaceChildren(
        el('span', { class: 'info-title' }, [el('b', { text: `Random ${role.toLowerCase()}` })]),
        el('span', { class: 'info-line', text: `A surprise ${role.toLowerCase()} every match, picked when the fight starts. Switch the tab above to pick from one role.` }),
      );
      return;
    }
    const a = ANIMALS[pick], sk = SKILLS[a.skill], u = ULTS[a.ult], info = ENCYCLOPEDIA[a.id];
    detail.replaceChildren(
      el('span', { class: 'info-title' }, [el('b', { text: info.title }), ` (${info.local}) `, roleBadge(a.role)]),
      el('span', { class: 'info-line st', text: `${maxHpOf(a)} HP · speed ${a.speed}` }),
      el('span', { class: 'info-line' }, [el('b', { text: `Skill: ${sk.name}. ` }), sk.desc]),
      el('span', { class: 'info-line' }, [el('b', { text: `Ultimate: ${u.name}. ` }), u.desc]),
      el('span', { class: 'info-line role-line' }, [el('b', { text: `${ROLES[a.role].name}: ` }), ROLES[a.role].desc]),
      el('span', { class: 'info-line fact' }, [el('b', { text: 'Did you know? ' }), info.facts[0]]),
    );
  };
  const show = () => {
    const ids = animalsIn(filter);
    const buttons = ids.map((i) => {
      const a = ANIMALS[i];
      return el('button', { type: 'button', class: 'pick', onclick: () => choose(i), ondblclick: onStart }, [
        iconCanvas(60, (c, sz) => drawAnimal(c, a, sz / 2, sz * 0.56, sz * 0.3, Math.PI / 2)),
        el('b', { text: a.name }),
        roleBadge(a.role),
      ]);
    });
    const label = filter === 'all' ? 'Random animal' : `Random ${ROLES[filter].name.toLowerCase()}`;
    const random = el('button', { type: 'button', class: 'pick random', onclick: () => choose(RANDOM), ondblclick: onStart }, [
      iconCanvas(60, drawDie), el('b', { text: label }),
    ]);
    const all = [...buttons, random], keys = [...ids, RANDOM];
    container.replaceChildren(...all);
    all.forEach((b, k) => b.setAttribute('aria-pressed', String(keys[k] === selected)));
  };
  const choose = (pick) => {
    selected = pick;
    show();
    describe(pick);
    onPick(pick);
  };
  buildChoice(tabs, ROLE_TABS.map((id) => ({ id, label: id === 'all' ? 'All' : ROLES[id].name })), filter, (id) => {
    filter = id;
    onFilter(id);
    if (selected !== RANDOM && !animalsIn(id).includes(selected)) return choose(animalsIn(id)[0]); // the old pick isn't in this role
    show();
    describe(selected);
  });
  show();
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

/** Fills a dropdown. options: [{ id, label }] */
export function buildSelect(select, options, selected, onPick) {
  select.replaceChildren(...options.map((o) => el('option', { value: o.id, text: o.label })));
  select.value = selected;
  select.onchange = () => onPick(select.value);
}

/** Tabs that show one panel at a time. tabs: buttons with data-view naming the panel each one shows. */
export function wireTabs(tabs) {
  const show = (tab) => tabs.forEach((t) => {
    t.setAttribute('aria-selected', String(t === tab));
    document.getElementById(t.dataset.view).hidden = t !== tab;
  });
  tabs.forEach((t) => t.addEventListener('click', () => show(t)));
}

export function foodStats(f) {
  const eat = `eat +${Math.round(f.heal * FIGHTER.eatScale)}`;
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
  // combo attacks: each pair of different melee foods, with both foods' icons
  const combo = ([key, c]) => el('li', { class: 'food combo' }, [
    el('div', { class: 'combo-icons' }, key.split('+').map((type) => iconCanvas(30, (g, s) => drawFoodIcon(g, type, s / 2, s / 2 + 1, 9)))),
    el('div', {}, [el('b', { text: c.name }), el('span', { text: c.desc }), el('em', { text: `${key.split('+').map((t) => FOODS[t].name).join(' + ')} · ${c.damage} damage` })]),
  ]);
  const combos = [
    el('h4', { class: 'food-role', text: `Combos: carry two different melee foods. Land ${COMBO.build} hits in a row and your next swing is the pair's own finisher.` }),
    el('ul', { class: 'foods' }, Object.entries(COMBOS).map(combo)),
  ];
  container.replaceChildren(...groups, ...combos, el('ul', { class: 'tiers' }, tiers));
}

/** The role guide: what each role is good at, and which animals have it. */
export function buildRoles(container) {
  container.replaceChildren(el('ul', { class: 'roles' }, ROLE_IDS.map((id) => el('li', {}, [
    roleBadge(id),
    el('span', { text: ` ${listNames(ANIMALS.filter((a) => a.role === id).map((a) => a.name))}: ${ROLES[id].desc}` }),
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
