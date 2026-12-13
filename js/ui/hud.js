/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The heads-up display: health, the two food slots, skill/dash/eat buttons,
// effects, kill feed and minimap. It only touches the page when a value changes,
// which keeps phones smooth.
import { FIGHTER, ULT, VISION } from '../core/config.js';
import { TAU, distXY } from '../shared/math.js';
import { byId, el } from '../shared/dom.js';
import { FOODS, FOOD_ROLES } from '../items/foods.js';
import { QUALITY, freshness } from '../items/quality.js';
import { activeWeapon, attackType, eatValue, hasFreeSlot, isDualWield, comboOf } from '../items/inventory.js';
import { COMBOS } from '../items/combos.js';
import { COMBO } from '../core/config.js';
import { reachableWeapon } from '../items/loot.js';
import { SKILLS, ULTS } from '../fighters/skills.js';
import { STATUSES, hasStatus } from '../fighters/status.js';
import { ROLES, roleMul } from '../fighters/roles.js';
import { ARMOR, ARMOR_SLOTS, MAX_LEVEL } from '../items/armor.js';
import { chefOffer } from '../world/chef.js';
import { reviveTarget } from '../fighters/revive.js';
import { REVIVE } from '../core/config.js';
import { ringStatus, isOutside } from '../world/ring.js';
import { THEMES } from '../world/themes.js';
import { drawArmorIcon, drawFoodIcon } from '../render2d/sprites.js';
import { STICK } from '../input/controls.js';
import { plural } from './text.js';
import { squadLeader, landingSpot } from '../fighters/squad.js';
import { dropProgress, canJump } from '../world/drop.js';
import { cardInReach, kitchenInReach } from '../world/recovery.js';
import { RECOVER } from '../core/config.js';
import { keyOf, options } from '../shared/options.js';
import { placeAt } from '../world/places.js';
import { PLACES } from '../core/config.js';

const MINIMAP_EVERY = 6; // redraw the minimap every few frames
export const PING_COLORS = { enemy: '#ff4a3a', loot: '#ffd23a', go: '#4aa8ff' };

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
  button.replaceChildren(icon, el('span', { class: 'slot-text' }, [name, tier]), bar, el('kbd', { text: keyOf(`slot${index + 1}`), 'data-key': `slot${index + 1}` }));
  return { button, icon, name, tier, sig: null };
}

export function createHud(controls) {
  const $ = byId;
  const r = Object.fromEntries(['hud', 'hudAlive', 'hudKills', 'hudRing', 'hpBar', 'hpText', 'statusList', 'feed', 'prompt', 'warn', 'vignette',
    'armorList', 'bSkill', 'bSkillName', 'bUlt', 'bUltName', 'bDash', 'bEat', 'bEatText', 'bGrab', 'bGrabText', 'bDrop', 'bFire', 'bPing', 'squad', 'squadCtl', 'bLead', 'bSolo', 'minimap', 'stickMove', 'stickAim', 'placeBanner', 'placeName', 'placeKind'].map((id) => [id, $(id)]));
  const slots = [0, 1].map((i) => buildSlot($(`slot${i}`), i));
  const armorChips = ARMOR_SLOTS.map((slot) => {
    const icon = el('canvas', { width: 48, height: 48 }), level = el('span');
    const li = el('li', { id: `armor-${slot}`, title: ARMOR[slot].name }, [icon, level]);
    return { slot, li, icon, level, sig: null };
  });
  r.armorList.replaceChildren(...armorChips.map((a) => a.li));
  const mini = r.minimap.getContext('2d');
  const cache = new Map();
  let frame = 0, lastPlace = null;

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
  /** A button's words and the key it's on (action: which key, from Settings). */
  const setButton = (node, text, action) => {
    const key = keyOf(action);
    if (cache.get(node) === text + key) return;
    cache.set(node, text + key);
    node.replaceChildren(text, el('kbd', { text: key, 'data-key': action }));
  };
  const setList = (node, key, items) => {
    if (cache.get(node) === key) return;
    cache.set(node, key);
    node.replaceChildren(...items);
  };

  for (const [node, action] of [[r.bSkill, 'skill'], [r.bUlt, 'ult'], [r.bDash, 'dash'], [r.bEat, 'eat'], [r.bGrab, 'grab'], [r.bDrop, 'drop'], [r.bPing, 'ping'], [r.bLead, 'lead'], [r.bSolo, 'split']]) bindPress(node, () => controls.press(action));
  slots.forEach((s, i) => bindPress(s.button, () => controls.pickSlot(i)));
  // Tap or click the minimap to ping that spot (from the balloon, that picks where your squad lands).
  let mapSize = 0;
  r.minimap.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const box = r.minimap.getBoundingClientRect();
    if (!mapSize || !box.width) return;
    controls.pingAt(((e.clientX - box.left) / box.width) * mapSize, ((e.clientY - box.top) / box.height) * mapSize);
  });
  // The attack button (third and first person on touch screens): keeps attacking while held.
  r.bFire.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    r.bFire.setPointerCapture?.(e.pointerId);
    controls.holdFire(true);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) r.bFire.addEventListener(type, () => controls.holdFire(false));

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

  /** facing: in the third and first person views, the way you look (drawn as an arrow), else null. */
  /** What to tell you on the way down: when to jump, who leads, and how to pick a landing spot. */
  function airPrompt(world, me) {
    const touch = controls.touchMode, team = world.teams !== world.fighters.length && world.fighters.some((f) => f !== me && f.alive && f.team === me.team);
    const spot = team && !me.solo ? landingSpot(world, me.team) : null, leader = team ? squadLeader(world, me.team) : null;
    if (me.air.phase !== 'ride') return spot && world.squads[me.team].spot ? 'Glide to the landing spot (the blue mark)' : 'Steer to pick your landing spot';
    if (!canJump(world.drop)) return dropProgress(world.drop) < world.drop.enter ? 'Almost over the island… get ready to jump' : 'Jumping!';
    const jump = touch ? 'Jump button' : `${keyOf('dash')} or click: jump`;
    if (!team) return touch ? 'Tap Jump whenever you like!' : `Press ${keyOf('dash')} or click to jump, any time!`;
    if (me.solo) return `Going solo · ${jump}`;
    const pick = touch ? 'tap the map: landing spot' : `${keyOf('ping')} or map: landing spot`;
    if (leader !== me) return `${leader.name || leader.animal.name} leads the landing · ${pick}`;
    if (world.squads[me.team].spot && dropProgress(world.drop) >= world.squads[me.team].spot.jumpAt) return 'Jump now to reach the landing spot!';
    return `You lead the squad · ${jump} · ${pick}`;
  }

  function drawMinimap(world, me, facing) {
    const size = r.minimap.width, k = size / world.size, { ring } = world;
    mini.setTransform(1, 0, 0, 1, 0, 0);
    mini.fillStyle = THEMES[world.theme].ground;
    mini.fillRect(0, 0, size, size);
    // dirt paths and village plazas, so the named places stand out
    mini.strokeStyle = 'rgba(120,84,40,.45)';
    mini.lineWidth = Math.max(2, PLACES.pathWidth * k);
    mini.lineCap = 'round';
    mini.lineJoin = 'round';
    for (const p of world.paths || []) {
      mini.beginPath();
      p.pts.forEach((q, i) => (i ? mini.lineTo(q.x * k, q.y * k) : mini.moveTo(q.x * k, q.y * k)));
      mini.stroke();
    }
    mini.fillStyle = 'rgba(120,84,40,.45)';
    for (const p of world.places || []) {
      if (p.kind !== 'village') continue;
      mini.beginPath();
      mini.arc(p.x * k, p.y * k, Math.max(4, PLACES.plaza * k), 0, TAU);
      mini.fill();
    }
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
    const radar = me?.alive && (hasStatus(me, 'keen') ? world.size : ROLES[me.animal.role]?.radar);
    if (radar) {
      // Scouts see rivals close by (but not hidden ones) on the minimap: red triangles, so they
      // don't look like teammates (round) even to someone who can't tell red from blue.
      mini.fillStyle = '#e8394a';
      mini.strokeStyle = '#2a1a14';
      mini.lineWidth = 2;
      for (const f of world.fighters) {
        if (f !== me && f.alive && f.team !== me.team && (!f.hidden || hasStatus(me, 'keen')) && distXY(f.x, f.y, me.x, me.y) < radar) {
          const x = f.x * k, y = f.y * k;
          mini.beginPath();
          if (!options.colorAssist) { // plain red dots, unless colour-blind shapes are on
            mini.arc(x, y, 5, 0, TAU);
            mini.fill();
            continue;
          }
          mini.moveTo(x, y - 7);
          mini.lineTo(x + 6, y + 5);
          mini.lineTo(x - 6, y + 5);
          mini.closePath();
          mini.fill();
          mini.stroke();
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
    const d = world.drop;
    const spot = d && !d.done && world.squads?.[me.team]?.spot;
    if (spot && !me.solo) { // your squad's landing spot
      mini.strokeStyle = '#4aa8ff';
      mini.lineWidth = 3;
      mini.beginPath();
      mini.arc(spot.x * k, spot.y * k, 9, 0, TAU);
      mini.moveTo(spot.x * k - 5, spot.y * k - 5);
      mini.lineTo(spot.x * k + 5, spot.y * k + 5);
      mini.moveTo(spot.x * k + 5, spot.y * k - 5);
      mini.lineTo(spot.x * k - 5, spot.y * k + 5);
      mini.stroke();
    }
    for (const kch of world.kitchens) { // recovery kitchens: a pot, grey once used
      mini.fillStyle = kch.used ? 'rgba(120,120,120,.8)' : '#ff8a3a';
      mini.strokeStyle = '#2a1a14';
      mini.lineWidth = 2;
      mini.beginPath();
      mini.arc(kch.x * k, kch.y * k, 7, 0, Math.PI);
      mini.closePath();
      mini.fill();
      mini.stroke();
      mini.fillRect(kch.x * k - 9, kch.y * k - 1, 18, 2);
    }
    for (const c of world.cards) { // your fallen teammates' lunch cards
      if (c.team !== me?.team) continue;
      mini.fillStyle = '#ffffff';
      mini.strokeStyle = '#4aa8ff';
      mini.lineWidth = 2;
      mini.fillRect(c.x * k - 5, c.y * k - 4, 10, 8);
      mini.strokeRect(c.x * k - 5, c.y * k - 4, 10, 8);
    }
    if (d && !d.done) { // the balloon's route, and the balloon
      mini.strokeStyle = 'rgba(255,255,255,.8)';
      mini.lineWidth = 2;
      mini.setLineDash([3, 4]);
      mini.beginPath();
      mini.moveTo(d.ax * k, d.ay * k);
      mini.lineTo(d.bx * k, d.by * k);
      mini.stroke();
      mini.setLineDash([]);
      mini.fillStyle = '#ff7a5a';
      mini.fillRect(d.x * k - 6, d.y * k - 4, 12, 8);
    }
    for (const c of world.airdrops) { // air deliveries on their way down
      mini.fillStyle = '#ffd23a';
      mini.strokeStyle = '#2a1a14';
      mini.lineWidth = 2;
      mini.beginPath();
      for (let i = 0; i < 10; i++) {
        const a2 = (i / 10) * TAU - Math.PI / 2, rr = i % 2 ? 4 : 9;
        mini.lineTo(c.x * k + Math.cos(a2) * rr, c.y * k + Math.sin(a2) * rr);
      }
      mini.closePath();
      mini.fill();
      mini.stroke();
    }
    for (const pg of world.pings) { // your team's pings
      if (pg.team !== me?.team) continue;
      mini.fillStyle = PING_COLORS[pg.kind];
      mini.strokeStyle = '#2a1a14';
      mini.lineWidth = 2;
      mini.beginPath();
      mini.moveTo(pg.x * k, pg.y * k - 7);
      mini.lineTo(pg.x * k + 6, pg.y * k);
      mini.lineTo(pg.x * k, pg.y * k + 7);
      mini.lineTo(pg.x * k - 6, pg.y * k);
      mini.closePath();
      mini.fill();
      mini.stroke();
    }
    // teammates always show, in blue
    mini.fillStyle = '#4aa8ff';
    mini.strokeStyle = '#2a1a14';
    mini.lineWidth = 2;
    for (const f of world.fighters) {
      if (f === me || !f.alive || f.team !== me?.team) continue;
      mini.beginPath();
      mini.arc(f.x * k, f.y * k, 5, 0, TAU);
      mini.fill();
      mini.stroke();
    }
    if (me?.air || !world.drop?.done) { // on the way down: every place's name, to pick where to land
      mini.font = `${Math.round(size / 22)}px sans-serif`;
      mini.textAlign = 'center';
      mini.lineWidth = 3;
      mini.strokeStyle = 'rgba(42,26,20,.85)';
      mini.fillStyle = '#fff6e6';
      for (const p of world.places || []) {
        const x = Math.max(30, Math.min(size - 30, p.x * k)), y = Math.max(12, Math.min(size - 6, p.y * k - 6));
        mini.strokeText(p.name, x, y);
        mini.fillText(p.name, x, y);
      }
    }
    if (me?.alive) {
      mini.fillStyle = '#ffd23a';
      mini.strokeStyle = '#2a1a14';
      mini.lineWidth = 3;
      mini.beginPath();
      if (facing === null) mini.arc(me.x * k, me.y * k, 7, 0, TAU);
      else { // an arrow pointing the way you look, so it's easy not to get lost
        const x = me.x * k, y = me.y * k, c = Math.cos(facing), sn = Math.sin(facing);
        mini.moveTo(x + c * 12, y + sn * 12);
        mini.lineTo(x - c * 7 - sn * 8, y - sn * 7 + c * 8);
        mini.lineTo(x - c * 3, y - sn * 3);
        mini.lineTo(x - c * 7 + sn * 8, y - sn * 7 - c * 8);
        mini.closePath();
      }
      mini.fill();
      mini.stroke();
    }
  }

  /** Team modes: each teammate's name and health, and whether they're down or out. */
  function updateSquad(world, me) {
    const team = world.teams !== world.fighters.length, mates = team ? world.fighters.filter((f) => f.team === me.team && f !== me) : [];
    const leader = team ? squadLeader(world, me.team) : null;
    const key = `${leader?.id}:${me.solo}|` + mates.map((f) => `${f.id}:${f.solo}:${f.alive ? (f.downed ? 'd' + Math.ceil(f.downed.hp / 10) : Math.ceil((f.hp / f.maxHp) * 20)) : 'x'}`).join();
    r.squadCtl.hidden = !team || !me.alive || !mates.some((f) => f.alive);
    setButton(r.bLead, me.solo ? 'Rejoin & lead' : leader === me ? 'Pass lead' : 'Next leader', 'lead');
    setButton(r.bSolo, me.solo ? 'Rejoin' : 'Go solo', 'split');
    setList(r.squad, key, mates.map((f) => {
      const state = [!f.alive ? 'out' : f.downed ? 'down' : '', f === leader ? 'lead' : '', f.solo ? 'solo' : ''].filter(Boolean).join(' ');
      const li = el('li', { class: state }, [el('b', { text: f.name || f.animal.name }), el('i')]);
      li.style.setProperty('--hp', `${f.alive ? (f.downed ? (f.downed.hp / REVIVE.downHp) * 100 : (f.hp / f.maxHp) * 100) : 0}%`);
      li.title = state === 'out' ? 'Out' : state === 'down' ? 'Knocked down' : 'Fighting';
      return li;
    }));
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

  /** facing: the way you look in the third and first person views, or null in the top view. */
  function update(world, viewerId, fx, facing = null) {
    const me = world.fighters[viewerId];
    if (!me) return;
    mapSize = world.size;
    const weapon = activeWeapon(me), skill = SKILLS[me.animal.skill], status = ringStatus(world.ring);

    const solo = world.teams === world.fighters.length;
    setText(r.hudAlive, solo ? `${world.aliveCount} alive` : `${plural(world.teamsAlive, 'team')} left`);
    setText(r.hudKills, plural(me.kills, 'splat'));
    setText(r.hudRing, world.drop && !world.drop.done ? (me.air ? 'Dropping in…' : 'Waiting for everyone to land') : status.text);
    r.hudRing.classList.toggle('urgent', status.urgent);

    setVar(r.hpBar, '--hp', `${Math.max(0, (me.hp / me.maxHp) * 100).toFixed(1)}%`);
    r.hpBar.classList.toggle('low', me.hp / me.maxHp < 0.35);
    setText(r.hpText, `${Math.ceil(me.hp)}/${me.maxHp} · ${me.animal.name} (${ROLES[me.animal.role].name})`);

    // a combo pair shows its name and how many hits it still needs (filled dots), or that it's ready
    const combo = comboOf(me), built = combo && me.combo && world.time - me.combo.at <= COMBO.window ? me.combo.hits : 0;
    const comboReady = combo && built >= COMBO.build;
    const comboText = combo ? `${COMBOS[combo].name} ${comboReady ? 'ready!' : '●'.repeat(built) + '○'.repeat(COMBO.build - built)}` : '';
    const extra = { hidden: me.still >= VISION.stillTime ? 'Sneaking' : 'Hidden', dual: 'Dual wield', combo: comboText };
    const effects = Object.keys(me.status).concat(me.hidden ? ['hidden'] : [], isDualWield(me) ? ['dual'] : [], combo ? ['combo'] : []);
    setList(r.statusList, effects.join() + extra.hidden + comboText, effects.map((n) =>
      el('li', { class: extra[n] || STATUSES[n].good ? 'good' : 'bad', text: extra[n] || STATUSES[n].label })));
    setList(r.feed, fx.feed.map((f) => f.text).join('|'), fx.feed.map((f) => el('li', { class: f.mine ? 'mine' : '', text: f.text })));

    me.slots.forEach((w, i) => updateSlot(slots[i], w, i === me.active));
    // the attack button says what the held food does: swing a melee food (or a paw), drink, set a trap, or throw
    const kind = FOODS[attackType(me)].kind;
    const fireText = comboReady ? COMBOS[combo].name : kind === 'melee' ? 'Swing' : kind === 'drink' ? 'Drink' : kind === 'trap' ? 'Set trap' : 'Throw';
    if (r.bFire.textContent !== fireText) r.bFire.textContent = fireText;
    updateArmor(me);
    setText(r.bSkillName, skill.name);
    setVar(r.bSkill, '--cd', `${Math.max(0, me.skillCooldown / skill.cooldown) * 100}%`);
    r.bSkill.classList.toggle('ready', me.skillCooldown <= 0);
    setText(r.bUltName, ULTS[me.animal.ult].name);
    setVar(r.bUlt, '--cd', `${(1 - me.ult / ULT.charge) * 100}%`);
    r.bUlt.classList.toggle('ready', me.ult >= ULT.charge);
    // In the air only what matters shows: while riding, Dash turns into a big Jump button.
    const ride = me.air?.phase === 'ride', canGo = ride && canJump(world.drop);
    r.hud.classList.toggle('air', Boolean(me.air));
    r.hud.classList.toggle('ride', ride);
    r.hud.classList.toggle('wait', ride && !canGo);
    setButton(r.bDash, ride ? (canGo ? 'Jump!' : 'Wait…') : 'Dash', 'dash');
    setVar(r.bDash, '--cd', ride ? '0%' : `${Math.max(0, me.dashCooldown / (FIGHTER.dashCooldown * roleMul(me, 'dashCooldown'))) * 100}%`);
    setText(r.bEatText, weapon && !me.eating ? `Eat +${eatValue(weapon, me)}` : me.eating ? 'Munch…' : 'Eat');
    r.bEat.disabled = !weapon || Boolean(me.eating);
    r.bDrop.disabled = !weapon;

    updateSquad(world, me);
    // The grab button: reviving a teammate comes first, then lunch cards and kitchens, then the chef, then swapping food.
    const up = me.alive && !me.air && !me.downed, nameOf = (f) => f.name || f.animal.name;
    const mate = up && reviveTarget(world, me);
    const card = !mate && up && cardInReach(world, me);
    const kitchen = !mate && !card && up && me.cards.length > 0 && kitchenInReach(world, me);
    const offer = !mate && !card && !kitchen && up && chefOffer(world, me);
    const ground = !offer && !card && !kitchen && up && reachableWeapon(world, me);
    const swap = ground && !hasFreeSlot(me);
    r.bGrab.hidden = !offer && !swap && !mate && !card && !kitchen && !me.recalling;
    let button = '', prompt = '';
    const reviving = world.fighters[me.reviving];
    const carried = me.cards.map((c) => nameOf(world.fighters[c.of])).join(' & ');
    if (me.recalling) {
      button = `Cooking ${Math.floor((me.recalling.t / RECOVER.time) * 100)}%`;
      prompt = `Stay at the kitchen: bringing back ${carried}…`;
    } else if (kitchen) {
      button = `Bring back ${carried}`;
      prompt = `${keyOf('grab')}: cook ${carried} back at the Recovery Kitchen`;
    } else if (card) {
      button = `Take ${nameOf(world.fighters[card.of])}'s card`;
      prompt = `${keyOf('grab')}: pick up ${nameOf(world.fighters[card.of])}'s lunch card, then take it to a Recovery Kitchen`;
    } else if (reviving?.downed) {
      button = `Reviving ${Math.floor((reviving.downed.revive / REVIVE.time) * 100)}%`;
      prompt = `Stay close: reviving ${reviving.name || reviving.animal.name}…`;
    } else if (mate) {
      button = `Revive ${mate.name || mate.animal.name}`;
      prompt = `${keyOf('grab')}: revive ${mate.name || mate.animal.name}`;
    } else if (offer) {
      const { piece, food } = offer, name = ARMOR[piece.slot].name, gives = FOODS[food.type].name;
      const what = piece.level < MAX_LEVEL ? `${name} to Lv ${piece.level + 1}` : `repair ${name}`;
      button = `Chef: ${what}`;
      prompt = `${keyOf('grab')}: give your ${gives} to the chef (${what})`;
    } else if (swap) {
      const swapText = `${QUALITY[ground.weapon.tier].label} ${FOODS[ground.weapon.type].name}`;
      button = `Swap: ${swapText}`;
      prompt = `${keyOf('grab')} to swap for ${swapText}`;
    }
    setText(r.bGrabText, button);
    if (me.air) prompt = airPrompt(world, me);
    setText(r.prompt, controls.touchMode && !me.air ? (offer ? `Gives your ${FOODS[offer.food.type].name}` : '') : prompt);
    const myCard = !me.alive && (world.cards.find((c) => c.of === me.id) || world.fighters.find((f) => f.cards.some((c) => c.of === me.id))?.cards.find((c) => c.of === me.id));
    const warn = me.downed ? `You're down! Crawl to a teammate (${Math.ceil(me.downed.hp / REVIVE.bleed)}s left)`
      : myCard ? `Your team can bring you back: your lunch card has ${Math.ceil(myCard.life)}s left`
      : me.alive && me.cards.length ? `Carrying ${carried}'s card: find a Recovery Kitchen (pot on the map)`
      : me.alive && !me.air && isOutside(world.ring, me.x, me.y) ? 'Get inside the ring! The ants are biting! Follow the arrow' : '';
    setText(r.warn, warn);

    // walking into a named place shows its name for a moment, like arriving somewhere
    const here = me.alive && !me.air ? placeAt(world.places, me.x, me.y) : null;
    if (here !== lastPlace) {
      lastPlace = here;
      if (here) {
        setText(r.placeName, here.name);
        setText(r.placeKind, here.kind === 'village' ? 'Village · food in the plaza' : here.kind === 'landmark' ? 'Landmark · food inside' : 'Grove · cover under the trees');
        r.placeBanner.classList.remove('show');
        void r.placeBanner.offsetWidth; // restart the fade
        r.placeBanner.classList.add('show');
      }
    }
    setVar(r.vignette, '--hurt', fx.hurt.toFixed(2));
    placeStick(r.stickMove, controls.sticks.move);
    placeStick(r.stickAim, controls.sticks.aim);
    if (frame++ % (facing === null && !me.air ? MINIMAP_EVERY : 2) === 0) drawMinimap(world, me, facing);
  }

  return { update, show: (on) => (r.hud.hidden = !on) };
}
