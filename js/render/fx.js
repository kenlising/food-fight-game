/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Turns game events into things you see and hear: crumbs, splats on the ground,
// floating labels, the kill feed, screen shake and sounds. Shared by 2D and 3D.
import { TAU, distXY, removeWhere, rnd } from '../shared/math.js';
import { FOODS } from '../items/foods.js';
import { COMBOS } from '../items/combos.js';
import { FEEL } from '../core/config.js';
import { feedLine, floatLabel } from '../ui/text.js';

const LIMITS = { decals: 220, particles: 600, feed: 5 };
const FEED_LIFE = 5, FLOAT_LIFE = 1.1;

export const createFx = (lowPower = false) => ({
  particles: [], decals: [], floats: [], feed: [], lines: [], rings: [], hurt: 0, lowPower,
  hitMark: 0, hitKind: 'hit', // a quick mark on the crosshair when your throw lands ('hit', 'down' or 'ko')
  pause: 0, // a blink of slowed time when a big hit lands (main.js runs the game slower while it lasts)
  hurtFrom: [], // where the last rivals who hurt you stood, for the red arcs that point at them
});
const HIT_MARK = { hit: 0.16, down: 0.4, ko: 0.5 };
const markHit = (fx, kind) => {
  fx.hitMark = HIT_MARK[kind];
  fx.hitKind = kind;
};

function burst(fx, x, y, color, count, speed = 180, size = 4) {
  if (fx.lowPower) count = Math.ceil(count / 2);
  for (let i = 0; i < count && fx.particles.length < LIMITS.particles; i++) {
    const a = rnd(0, TAU), v = rnd(0.3, 1) * speed;
    fx.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.3, 0.6), color, size: rnd(size * 0.5, size) });
  }
}

function decal(fx, x, y, r, color) {
  const blobs = [[0, 0, r * 0.6]];
  for (let i = 0; i < 6; i++) {
    const a = rnd(0, TAU), d = r * rnd(0.45, 0.9);
    blobs.push([Math.cos(a) * d, Math.sin(a) * d, r * rnd(0.12, 0.3)]);
  }
  fx.decals.push({ x, y, r, color, blobs });
  if (fx.decals.length > LIMITS.decals) fx.decals.shift();
}

const pause = (fx, time) => { fx.pause = Math.max(fx.pause, time); };
/** Remembers where a rival stood when they hurt you (once per rival, the newest few). */
function hurtFrom(fx, src) {
  if (!src) return;
  const old = fx.hurtFrom.find((h) => h.id === src.id), life = FEEL.hurtFrom.life;
  if (old) Object.assign(old, { x: src.x, y: src.y, life });
  else fx.hurtFrom.push({ id: src.id, x: src.x, y: src.y, life });
  if (fx.hurtFrom.length > FEEL.hurtFrom.max) fx.hurtFrom.shift();
}

const float = (fx, x, y, text, color = '#fff') => fx.floats.push({ x, y, text, color, life: FLOAT_LIFE });
const ring = (fx, x, y, r, color) => fx.rings.push({ x, y, r, color, life: 0.35 });

export function handleEvents(fx, world, events, { viewerId, cam, audio }) {
  const me = world.fighters[viewerId];
  const play = (name, e) => audio.play(name, e.x, e.y, cam);
  for (const e of events) {
    const label = floatLabel(e, viewerId);
    const line = feedLine(world, e, viewerId);
    const last = fx.feed[fx.feed.length - 1];
    if (line && last?.base === line) Object.assign(last, { n: last.n + 1, text: `${line} ×${last.n + 1}`, life: FEED_LIFE }); // the same line again: count it
    else if (line) fx.feed.push({ text: line, base: line, n: 1, mine: line.startsWith('You'), life: FEED_LIFE });
    switch (e.type) {
      case 'throw': play(FOODS[e.food].sound || 'throw', e); break;
      case 'drink': burst(fx, e.x, e.y, FOODS[e.food].color, 12, 140, 4); play('good', e); break;
      case 'trap': play('pickup', e); break;
      case 'armorUp': if (e.id === viewerId) audio.play('pickup'); break;
      case 'armorBreak': burst(fx, e.x, e.y, '#c9d3dc', 10, 160, 4); play('break', e); break;
      case 'upgrade': ring(fx, e.x, e.y, 70, '#ffd23a'); burst(fx, e.x, e.y, '#ffd23a', 16, 160, 5); play('good', e); break;
      case 'chefArrive': audio.play('secret'); break;
      case 'slip': burst(fx, e.x, e.y, '#f7d64a', 10, 160, 4); play('bad', e); break;
      case 'stick': play('block', e); break;
      case 'catch': play('pickup', e); break;
      case 'swing':
        if (FOODS[e.food]?.whip) fx.lines.push({ x: e.x, y: e.y, tx: e.x + Math.cos(e.angle) * e.range, ty: e.y + Math.sin(e.angle) * e.range, life: 0.15, color: FOODS[e.food].color, width: 6 });
        play('swing', e);
        break;
      case 'splat':
        burst(fx, e.x, e.y, e.color, FOODS[e.food].damage < 5 ? 3 : 7, 150, 4);
        if (Math.random() < (FOODS[e.food].decalChance ?? 1)) decal(fx, e.x, e.y, FOODS[e.food].splat || 10, e.color);
        break;
      case 'hit': {
        if (e.amount >= 1) float(fx, e.x + rnd(-8, 8), e.y - 24, String(Math.round(e.amount)), '#ffd23a');
        const byRival = e.by >= 0 && e.by !== e.id;
        if (e.id === viewerId) {
          fx.hurt = Math.min(1, fx.hurt + e.amount / 40);
          cam.shake = Math.min(12, cam.shake + e.amount * 0.4);
          if (byRival) {
            hurtFrom(fx, world.fighters[e.by]);
            audio.play('hurt');
            if (e.melee) pause(fx, FEEL.pause.hurt);
          }
        } else if (e.by >= 0) play(e.melee ? 'thud' : 'hit', e);
        if (e.by === viewerId && byRival) {
          if (e.melee) { // your swing connects: a blink of hit-pause and a nudge of the camera
            pause(fx, FEEL.pause.melee);
            cam.shake = Math.min(12, cam.shake + FEEL.dealShake);
          } else audio.play('tick'); // your throw landed, even far away
          // a plain hit never hides a bigger mark (knocked down, splatted) that's still showing
          if (fx.hitKind === 'hit' || fx.hitMark <= 0) markHit(fx, 'hit');
        }
        break;
      }
      case 'boom':
        decal(fx, e.x, e.y, 70, FOODS[e.food].color);
        burst(fx, e.x, e.y, FOODS[e.food].color, 26, 320, 7);
        burst(fx, e.x, e.y, '#4a9a30', 10, 260, 6);
        play('boom', e);
        if (me?.alive && distXY(e.x, e.y, me.x, me.y) < 400) cam.shake = Math.min(14, cam.shake + 8);
        break;
      case 'ko': {
        const f = world.fighters[e.id];
        if (e.by === viewerId && e.id !== viewerId) {
          markHit(fx, 'ko');
          pause(fx, FEEL.pause.ko);
          audio.play('splatted');
        }
        burst(fx, e.x, e.y, f.animal.body, 24, 260, 7);
        decal(fx, e.x, e.y, 46, '#7a2a20');
        play('ko', e);
        break;
      }
      case 'block': play('block', e); break;
      case 'pickup': if (e.id === viewerId) audio.play('pickup'); break;
      case 'eat': burst(fx, e.x, e.y, FOODS[e.food].color, 8, 90, 4); play('munch', e); break;
      case 'healed': burst(fx, e.x, e.y, '#7be05a', 10, 120, 4); if (e.id === viewerId) audio.play('heal'); break;
      case 'break': burst(fx, e.x, e.y, FOODS[e.food].color, 6, 100, 3); if (e.id === viewerId) audio.play('break'); break;
      case 'power': burst(fx, e.x, e.y, e.good ? '#ffd23a' : '#9b59d0', 14, 160, 5); play(e.good ? 'good' : 'bad', e); break;
      case 'dash': burst(fx, e.x, e.y + 14, 'rgba(255,255,255,.85)', 8, 120, 6); play('dash', e); break;
      case 'skill': ring(fx, e.x, e.y, 90, '#fff'); play('skill', e); break;
      case 'ult': ring(fx, e.x, e.y, 160, '#a46be8'); burst(fx, e.x, e.y, '#c9a8f0', 20, 220, 6); play('secret', e); break;
      case 'jump': play('dash', e); break;
      case 'glide': burst(fx, e.x, e.y, '#8fd06a', 8, 110, 4); play('dash', e); break;
      case 'glideLand': burst(fx, e.x, e.y, '#c8a070', 8, 130, 4); break;
      case 'touchdown': ring(fx, e.x, e.y, 60, '#ffffff'); burst(fx, e.x, e.y, '#c8a070', 10, 160, 5); if (e.id === viewerId) audio.play('swing'); break;
      case 'down': burst(fx, e.x, e.y, '#ff5a3a', 14, 180, 5); play('ko', e); if (e.by === viewerId) { markHit(fx, 'down'); pause(fx, FEEL.pause.ko); } break;
      case 'revived': ring(fx, e.x, e.y, 70, '#7be05a'); burst(fx, e.x, e.y, '#7be05a', 14, 140, 5); play('heal', e); break;
      case 'recalled': ring(fx, e.x, e.y, 110, '#ff8a3a'); burst(fx, e.x, e.y, '#ffd23a', 20, 180, 6); play('heal', e); break;
      case 'cardTaken': play('pickup', e); break;
      case 'lunge': burst(fx, e.tx, e.ty, '#ffffff', 8, 120, 4); break;
      case 'combo': { // a combo finisher: a big coloured shockwave where it lands, a heavy thud and a hit-pause
        const c = COMBOS[e.combo], at = e.blast || { x: e.x + Math.cos(e.angle) * 60, y: e.y + Math.sin(e.angle) * 60, r: 90 };
        ring(fx, at.x, at.y, at.r, c.color);
        ring(fx, at.x, at.y, at.r * 0.6, '#ffffff');
        burst(fx, at.x, at.y, c.color, 22, 300, 6);
        burst(fx, at.x, at.y, '#ffffff', 10, 220, 4);
        play('combo', e);
        if (me?.alive && distXY(e.x, e.y, me.x, me.y) < 450) cam.shake = Math.min(14, cam.shake + (e.id === viewerId ? 7 : 4));
        if (e.id === viewerId && e.hits) pause(fx, FEEL.pause.backstab);
        break;
      }
      case 'comboready': if (e.id === viewerId) play('tick', e); break;
      case 'backstab':
        burst(fx, e.x, e.y, '#ff4a6a', 12, 170, 5);
        play('backstab', e);
        if (e.id === viewerId) { markHit(fx, 'down'); pause(fx, FEEL.pause.backstab); }
        break;
      case 'deflect': ring(fx, e.x, e.y, 36, '#ffffff'); play('block', e); break;
      case 'swapped': // a mouse-deer's trick moved this animal: make it plain, so it doesn't feel like a glitch
        ring(fx, e.x, e.y, 90, '#ffe680');
        burst(fx, e.x, e.y, '#ffe680', 16, 160, 5);
        if (e.id === viewerId) { audio.play('secret'); cam.shake = Math.min(12, cam.shake + 5); }
        break;
      case 'airdropIncoming': audio.play('secret'); break;
      case 'airdropLanded': ring(fx, e.x, e.y, 120, '#ffd23a'); burst(fx, e.x, e.y, '#ffd23a', 24, 260, 6); play('boom', e); break;
      case 'ping': if (world.fighters[viewerId]?.team === e.team) audio.play('pickup'); break;
      case 'land': ring(fx, e.x, e.y, 80, '#ffd23a'); burst(fx, e.x, e.y, '#c8a070', 12, 200, 5); break;
      case 'tongue': fx.lines.push({ x: e.x, y: e.y, tx: e.tx, ty: e.ty, life: 0.2 }); break;
      case 'secret': burst(fx, e.x, e.y, '#ffe680', 16, 140, 4); if (e.id === viewerId) audio.play('secret'); break;
      case 'teleport': burst(fx, e.fromX, e.fromY, '#6b4423', 10, 140, 5); burst(fx, e.x, e.y, '#6b4423', 10, 140, 5); play('secret', e); break;
      default: break;
    }
    if (label) {
      const color = e.type === 'power' ? (e.good ? '#ffd23a' : '#d8a0ff') : e.type === 'healed' ? '#7be05a' : e.type === 'upgrade' ? '#ffd23a' : e.type === 'ult' ? '#e2ccff' : e.type === 'backstab' ? '#ff8aa0' : '#fff';
      float(fx, e.x, e.y - 40, label, color);
    }
  }
  if (fx.feed.length > LIMITS.feed) fx.feed.splice(0, fx.feed.length - LIMITS.feed);
}

export function updateFx(fx, dt) {
  const drag = Math.exp(-5 * dt);
  for (const p of fx.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= drag;
    p.vy *= drag;
  }
  for (const list of [fx.floats, fx.feed, fx.lines, fx.rings, fx.hurtFrom]) for (const item of list) item.life -= dt;
  for (const list of [fx.particles, fx.floats, fx.feed, fx.lines, fx.rings, fx.hurtFrom]) removeWhere(list, (item) => item.life <= 0);
  fx.hurt = Math.max(0, fx.hurt - dt * 1.5);
  fx.hitMark = Math.max(0, fx.hitMark - dt);
  fx.pause = Math.max(0, fx.pause - dt);
}
