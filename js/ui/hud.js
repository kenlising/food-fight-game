/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The heads-up display: health, the two food slots, skill/dash/eat buttons,
// effects, kill feed and minimap. It only touches the page when a value changes,
// which keeps phones smooth.
import { MAP_SIZE, FIGHTER, ULT } from '../core/config.js';
import { TAU, distXY } from '../shared/math.js';
import { byId, el } from '../shared/dom.js';
import { FOODS, FOOD_ROLES } from '../items/foods.js';
import { QUALITY, freshness } from '../items/quality.js';
import { activeWeapon, eatValue, hasFreeSlot } from '../items/inventory.js';
import { reachableWeapon } from '../items/loot.js';
import { SKILLS, ULTS } from '../fighters/skills.js';
import { STATUSES, hasStatus } from '../fighters/status.js';
import { ROLES, roleMul } from '../fighters/roles.js';
import { ARMOR, ARMOR_SLOTS, MAX_LEVEL } from '../items/armor.js';
import { chefOffer } from '../world/chef.js';
import { ringStatus, isOutside } from '../world/ring.js';
import { THEMES } from '../world/themes.js';
import { drawArmorIcon, drawFoodIcon } from '../render2d/sprites.js';
import { STICK } from '../input/controls.js';
import { plural } from './text.js';

const MINIMAP_EVERY = 6; // redraw the minimap every few frames

/** Runs fn on press: instantly for touch and mouse, and on Enter/Space from the keyboard. */
function bindPress(node, fn) {
  node.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    fn();
  });
  node.addEventListener('click', (e) => e.detail === 0 && fn());
}

function buildSlot(button, index) {
  const icon = el('canvas', { width: 80, height: 80, class: 'slot-icon' });
  const name = el('span', { class: 'slot-name' });
  const tier = el('span', { class: 'slot-tier' });
  const bar = el('span', { class: 'slot-dur' }, el('i'));
  button.replaceChildren(icon, el('span', { class: 'slot-text' }, [name, tier]), bar, el('kbd', { text: String(index + 1) }));
  return { button, icon, name, tier, sig: null };
}

export function createHud(controls) {
  const $ = byId;
  const r = Object.fromEntries(['hud', 'hudAlive', 'hudKills', 'hudRing', 'hpBar', 'hpText', 'statusList', 'feed', 'prompt', 'warn', 'vignette',
    'armorList', 'bSkill', 'bSkillName', 'bUlt', 'bUltName', 'bDash', 'bEat', 'bEatText', 'bGrab', 'bGrabText', 'bDrop', 'minimap', 'stickMove', 'stickAim'].map((id) => [id, $(id)]));
  const slots = [0, 1].map((i) => buildSlot($(`slot${i}`), i));
  const armorChips = ARMOR_SLOTS.map((slot) => {
    const icon = el('canvas', { width: 48, height: 48 }), level = el('span');
    const li = el('li', { id: `armor-${slot}`, title: ARMOR[slot].name }, [icon, level]);
    return { slot, li, icon, level, sig: null };
  });
  r.armorList.replaceChildren(...armorChips.map((a) => a.li));
  const mini = r.minimap.getContext('2d');
  const cache = new Map();
  let frame = 0;

  const setText = (node, text) => {
    if (cache.get(node) !== text) {
      cache.set(node, text);
      node.textContent = text;
    }
  };
  const setVar = (node, name, value) => {
    const key = `${node.id}${name}`;
    if (cache.get(key) !== value) {
      cache.set(key, value);
      node.style.setProperty(name, value);
    }
  };
  const setList = (node, key, items) => {
    if (cache.get(node) === key) return;
    cache.set(node, key);
    node.replaceChildren(...items);
  };

  for (const [node, action] of [[r.bSkill, 'skill'], [r.bUlt, 'ult'], [r.bDash, 'dash'], [r.bEat, 'eat'], [r.bGrab, 'grab'], [r.bDrop, 'drop']]) bindPress(node, () => controls.press(action));
  slots.forEach((s, i) => bindPress(s.button, () => controls.pickSlot(i)));

  function updateSlot(s, weapon, active) {
    const sig = weapon ? `${weapon.type}:${weapon.tier}` : 'empty';
    if (sig !== s.sig) {
      s.sig = sig;
      const c = s.icon.getContext('2d');
      c.setTransform(2, 0, 0, 2, 0, 0);
      c.clearRect(0, 0, 40, 40);
      if (weapon) drawFoodIcon(c, weapon.type, 20, 21, 12);
      s.name.textContent = weapon ? FOODS[weapon.type].name : 'Empty';
      s.tier.textContent = weapon ? `${QUALITY[weapon.tier].label} · ${FOOD_ROLES[FOODS[weapon.type].role].label}` : 'Paw swipe';
      s.button.dataset.tier = weapon ? weapon.tier : 'none';
    }
    s.button.classList.toggle('active', active);
    setVar(s.button, '--dur', weapon ? `${Math.round(freshness(weapon) * 100)}%` : '0%');
  }

  function updateArmor(me) {
    for (const a of armorChips) {
      const p = me.armor[a.slot], sig = p ? p.level : 0;
      if (sig !== a.sig) {
        a.sig = sig;
        const c = a.icon.getContext('2d');
        c.setTransform(2, 0, 0, 2, 0, 0);
        c.clearRect(0, 0, 24, 24);
        drawArmorIcon(c, a.slot, 12, 12, 8, p ? p.level : 1);
        a.level.textContent = p ? String(p.level) : '–';
        a.li.className = p ? `lv${p.level}` : 'empty';
      }
      setVar(a.li, '--dur', p ? `${Math.round((p.dur / p.max) * 100)}%` : '0%');
    }
  }

  function drawMinimap(world, me) {
    const size = r.minimap.width, k = size / MAP_SIZE, { ring } = world;
    mini.setTransform(1, 0, 0, 1, 0, 0);
    mini.fillStyle = THEMES[world.theme].ground;
    mini.fillRect(0, 0, size, size);
    mini.fillStyle = 'rgba(42,26,20,.55)';
    for (const w of world.walls) if (!w.fake || w.found) mini.fillRect(w.x * k, w.y * k, Math.max(2, w.w * k), Math.max(2, w.h * k));
    mini.fillStyle = '#3a2410';
    for (const b of world.burrows) if (b.found) mini.fillRect(b.x * k - 3, b.y * k - 3, 6, 6);
    mini.fillStyle = 'rgba(70,24,8,.5)';
    mini.beginPath();
    mini.rect(0, 0, size, size);
    mini.arc(ring.x * k, ring.y * k, ring.r * k, 0, TAU, true);
    mini.fill();
    mini.strokeStyle = '#fff';
    mini.lineWidth = 2;
    mini.setLineDash([5, 4]);
    mini.beginPath();
    mini.arc(ring.next.x * k, ring.next.y * k, ring.next.r * k, 0, TAU);
    mini.stroke();
    mini.setLineDash([]);
    const radar = me?.alive && (hasStatus(me, 'keen') ? MAP_SIZE : ROLES[me.animal.role]?.radar);
    if (radar) {
      // Scouts see rivals close by (but not hidden ones) on the minimap.
      mini.fillStyle = '#e8394a';
      for (const f of world.fighters) {
        if (f !== me && f.alive && (!f.hidden || hasStatus(me, 'keen')) && distXY(f.x, f.y, me.x, me.y) < radar) {
          mini.beginPath();
          mini.arc(f.x * k, f.y * k, 5, 0, TAU);
          mini.fill();
        }
      }
    }
    if (world.chef.here) {
      mini.fillStyle = '#fff';
      mini.strokeStyle = '#2a1a14';
      mini.lineWidth = 3;
      mini.fillRect(world.chef.x * k - 7, world.chef.y * k - 7, 14, 14);
      mini.strokeRect(world.chef.x * k - 7, world.chef.y * k - 7, 14, 14);
    }
    if (me?.alive) {
      mini.fillStyle = '#ffd23a';
      mini.strokeStyle = '#2a1a14';
      mini.lineWidth = 3;
      mini.beginPath();
      mini.arc(me.x * k, me.y * k, 7, 0, TAU);
      mini.fill();
      mini.stroke();
    }
  }

  function placeStick(node, stick) {
    node.classList.toggle('on', Boolean(stick));
    if (!stick) return;
    const dx = stick.x - stick.sx, dy = stick.y - stick.sy, len = Math.hypot(dx, dy), k = len > STICK.radius ? STICK.radius / len : 1;
    node.style.setProperty('--x', `${stick.sx}px`);
    node.style.setProperty('--y', `${stick.sy}px`);
    node.style.setProperty('--kx', `${dx * k}px`);
    node.style.setProperty('--ky', `${dy * k}px`);
  }

  function update(world, viewerId, fx) {
    const me = world.fighters[viewerId];
    if (!me) return;
    const weapon = activeWeapon(me), skill = SKILLS[me.animal.skill], status = ringStatus(world.ring);

    setText(r.hudAlive, `${world.aliveCount} alive`);
    setText(r.hudKills, plural(me.kills, 'splat'));
    setText(r.hudRing, status.text);
    r.hudRing.classList.toggle('urgent', status.urgent);

    setVar(r.hpBar, '--hp', `${Math.max(0, (me.hp / me.maxHp) * 100).toFixed(1)}%`);
    r.hpBar.classList.toggle('low', me.hp / me.maxHp < 0.35);
    setText(r.hpText, `${Math.ceil(me.hp)}/${me.maxHp} · ${me.animal.name} (${ROLES[me.animal.role].name})`);

    const effects = Object.keys(me.status).concat(me.hidden ? ['hidden'] : []);
    setList(r.statusList, effects.join(), effects.map((n) =>
      el('li', { class: n === 'hidden' || STATUSES[n].good ? 'good' : 'bad', text: n === 'hidden' ? 'Hidden' : STATUSES[n].label })));
    setList(r.feed, fx.feed.map((f) => f.text).join('|'), fx.feed.map((f) => el('li', { class: f.mine ? 'mine' : '', text: f.text })));

    me.slots.forEach((w, i) => updateSlot(slots[i], w, i === me.active));
    updateArmor(me);
    setText(r.bSkillName, skill.name);
    setVar(r.bSkill, '--cd', `${Math.max(0, me.skillCooldown / skill.cooldown) * 100}%`);
    r.bSkill.classList.toggle('ready', me.skillCooldown <= 0);
    setText(r.bUltName, ULTS[me.animal.ult].name);
    setVar(r.bUlt, '--cd', `${(1 - me.ult / ULT.charge) * 100}%`);
    r.bUlt.classList.toggle('ready', me.ult >= ULT.charge);
    setVar(r.bDash, '--cd', `${Math.max(0, me.dashCooldown / (FIGHTER.dashCooldown * roleMul(me, 'dashCooldown'))) * 100}%`);
    setText(r.bEatText, weapon && !me.eating ? `Eat +${eatValue(weapon, me)}` : me.eating ? 'Munch…' : 'Eat');
    r.bEat.disabled = !weapon || Boolean(me.eating);
    r.bDrop.disabled = !weapon;

    // The grab button: the chef comes first, then swapping for food on the ground.
    const offer = me.alive && chefOffer(world, me);
    const ground = !offer && me.alive && reachableWeapon(world, me);
    const swap = ground && !hasFreeSlot(me);
    r.bGrab.hidden = !offer && !swap;
    let button = '', prompt = '';
    if (offer) {
      const { piece, food } = offer, name = ARMOR[piece.slot].name, gives = FOODS[food.type].name;
      const what = piece.level < MAX_LEVEL ? `${name} to Lv ${piece.level + 1}` : `repair ${name}`;
      button = `Chef: ${what}`;
      prompt = `E: give your ${gives} to the chef (${what})`;
    } else if (swap) {
      const swapText = `${QUALITY[ground.weapon.tier].label} ${FOODS[ground.weapon.type].name}`;
      button = `Swap: ${swapText}`;
      prompt = `E to swap for ${swapText}`;
    }
    setText(r.bGrabText, button);
    setText(r.prompt, controls.touchMode ? (offer ? `Gives your ${FOODS[offer.food.type].name}` : '') : prompt);
    setText(r.warn, me.alive && isOutside(world.ring, me.x, me.y) ? 'Get inside the ring! The ants are biting!' : '');

    setVar(r.vignette, '--hurt', fx.hurt.toFixed(2));
    placeStick(r.stickMove, controls.sticks.move);
    placeStick(r.stickAim, controls.sticks.aim);
    if (frame++ % MINIMAP_EVERY === 0) drawMinimap(world, me);
  }

  return { update, show: (on) => (r.hud.hidden = !on) };
}
