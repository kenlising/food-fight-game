/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Draws one frame of the field in 2D, bottom layer first: ground, splats,
// loot, props, animals, flying food, cover and treetops, then the ant ring on top.
import { MAP_SIZE } from '../core/config.js';
import { TAU, distXY, rnd } from '../shared/math.js';
import { roundRect, fillCircle, ellipsePath, makePattern, outlinedText } from '../shared/canvas.js';
import { FOODS } from '../items/foods.js';
import { QUALITY, freshness } from '../items/quality.js';
import { activeWeapon } from '../items/inventory.js';
import { leapHeight, isRolling } from '../fighters/skills.js';
import { hasStatus } from '../fighters/status.js';
import { THEMES } from '../world/themes.js';
import { viewRect, isVisible } from '../render/camera.js';
import { canSee } from '../render/sight.js';
import { drawAnimal, drawArmorIcon, drawChef, drawFood, drawFoodIcon, drawLunchbox, LEVEL_TRIM } from './sprites.js';

const SPIN = { roll: 10, tomato: 10, croissant: 18, kernel: 6, popcorn: 4, pbj: 6, pizza: 14, honey: 3 };


export function createScene2d(c) {
  const patterns = {};
  const themeArt = (id) => {
    if (patterns[id]) return patterns[id];
    const t = THEMES[id];
    const ground = makePattern(c, 160, (g, s) => {
      g.fillStyle = t.ground;
      g.fillRect(0, 0, s, s);
      if (t.terraces) {
        // wavy terrace edges; one full wave per tile so the pattern repeats seamlessly
        g.strokeStyle = t.groundSpecks[2];
        g.lineWidth = 4;
        for (const y0 of [40, 120]) {
          g.beginPath();
          for (let x = 0; x <= s; x += 8) g.lineTo(x, y0 + Math.sin((x / s) * TAU) * 10);
          g.stroke();
        }
      }
      for (let i = 0; i < 240; i++) {
        g.strokeStyle = t.groundSpecks[i % 3];
        g.lineWidth = 2;
        const x = Math.random() * s, y = Math.random() * s;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + rnd(-2, 2), y - rnd(4, 8));
        g.stroke();
      }
    });
    const decor = makePattern(c, 36, (g) => {
      g.fillStyle = t.decor.base;
      g.fillRect(0, 0, 36, 36);
      g.fillStyle = t.decor.color;
      g.fillRect(0, 0, 18, 36);
      g.fillRect(0, 0, 36, 18);
    });
    return (patterns[id] = { ground, decor });
  };

  function draw(world, fx, cam, viewerId, observer, time) {
    const theme = THEMES[world.theme], art = themeArt(world.theme), view = viewRect(cam, 100);
    const vis = (x, y, r) => isVisible(view, x, y, r);

    c.fillStyle = art.ground;
    c.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
    c.strokeStyle = theme.edge;
    c.lineWidth = 16;
    c.strokeRect(-8, -8, MAP_SIZE + 16, MAP_SIZE + 16);
    for (const d of world.decor) {
      if (!vis(d.x, d.y, 200)) continue;
      c.save();
      c.translate(d.x, d.y);
      c.rotate(d.angle);
      c.fillStyle = 'rgba(0,0,0,.1)';
      c.fillRect(-d.w / 2 + 6, -d.h / 2 + 8, d.w, d.h);
      c.fillStyle = art.decor;
      c.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
      c.restore();
    }
    for (const d of fx.decals) {
      if (!vis(d.x, d.y, d.r)) continue;
      c.globalAlpha = 0.55;
      c.fillStyle = d.color;
      for (const [bx, by, br] of d.blobs) fillCircle(c, d.x + bx, d.y + by, br);
    }
    c.globalAlpha = 1;
    drawHazards(world, vis, time);
    drawBurrows(world, observer, vis);
    drawNextRing(world);
    drawLoot(world, vis, time);
    drawChefSpot(world, vis, time);
    drawProps(world, theme, vis);
    drawWalls(world, theme, observer, vis);
    drawFighters(world, fx, viewerId, observer, vis, time);
    drawShots(world, vis, time);
    drawEffects(fx);
    drawCover(world, theme, observer, vis);
    drawCanopies(world, theme, observer, vis);
    drawLabels(world, viewerId, observer, vis);
    for (const f of fx.floats) {
      c.globalAlpha = Math.min(1, f.life * 2);
      outlinedText(c, f.text, f.x, f.y - (1.1 - f.life) * 40, f.text.length > 4 ? 16 : 18, f.color, 'center');
    }
    c.globalAlpha = 1;
    drawStorm(world, view, time);
  }

  function drawHazards(world, vis, time) {
    for (const h of world.hazards) {
      if (!vis(h.x, h.y, h.r)) continue;
      c.globalAlpha = Math.min(1, h.life);
      if (h.kind === 'banana') drawFood(c, 'banana', h.x, h.y, 9, h.x * 0.37);
      else if (h.kind === 'honey') {
        c.fillStyle = 'rgba(242,169,26,.55)';
        ellipsePath(c, h.x, h.y, h.r, h.r * 0.7);
        c.fill();
        c.fillStyle = 'rgba(255,220,120,.6)';
        for (let i = 0; i < 4; i++) fillCircle(c, h.x + Math.cos(i * 1.9) * h.r * 0.5, h.y + Math.sin(i * 1.9) * h.r * 0.3, 6 + 2 * Math.sin(time * 2 + i));
      } else if (h.kind === 'musk') {
        // a drifting cloud of buttered-popcorn smell
        c.fillStyle = 'rgba(255,236,170,.32)';
        ellipsePath(c, h.x, h.y, h.r, h.r * 0.75);
        c.fill();
        c.fillStyle = 'rgba(255,248,220,.7)';
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9 + time * 0.5;
          fillCircle(c, h.x + Math.cos(a) * h.r * 0.6, h.y + Math.sin(a * 1.3) * h.r * 0.4, 6);
        }
      } else {
        c.fillStyle = 'rgba(110,72,40,.75)';
        ellipsePath(c, h.x, h.y, h.r, h.r * 0.7);
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }

  function drawBurrows(world, observer, vis) {
    for (const b of world.burrows) {
      if (!vis(b.x, b.y, 40)) continue;
      const near = observer && distXY(b.x, b.y, observer.x, observer.y) < 160;
      c.globalAlpha = b.found ? 1 : near ? 0.35 : 0.1;
      c.fillStyle = '#7a5532';
      ellipsePath(c, b.x, b.y, 30, 20);
      c.fill();
      c.fillStyle = '#2a1a10';
      ellipsePath(c, b.x, b.y + 2, 20, 12);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  function drawNextRing(world) {
    const { ring } = world;
    if (ring.next.r >= ring.r - 1) return;
    c.setLineDash([16, 12]);
    c.strokeStyle = 'rgba(255,255,255,.75)';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(ring.next.x, ring.next.y, ring.next.r, 0, TAU);
    c.stroke();
    c.setLineDash([]);
  }

  function drawLoot(world, vis, time) {
    for (const item of world.loot) {
      if (!vis(item.x, item.y, 30)) continue;
      const bob = Math.sin(time * 3 + item.id) * 3;
      c.fillStyle = 'rgba(0,0,0,.18)';
      ellipsePath(c, item.x, item.y + 12, 14, 5);
      c.fill();
      if (item.kind === 'box') {
        drawLunchbox(c, item.x, item.y - 4 + bob, 12, time + item.id);
        continue;
      }
      if (item.kind === 'armor') {
        const p = item.piece;
        c.globalAlpha = 0.35 + 0.2 * Math.sin(time * 4 + item.id);
        c.fillStyle = p.level > 1 ? LEVEL_TRIM[p.level - 1] : '#fff';
        fillCircle(c, item.x, item.y - 2 + bob, 21);
        c.globalAlpha = 1;
        drawArmorIcon(c, p.slot, item.x, item.y - 2 + bob, 11, p.level);
        continue;
      }
      const w = item.weapon, q = QUALITY[w.tier];
      c.globalAlpha = 0.35 + 0.2 * Math.sin(time * 4 + item.id);
      c.fillStyle = q.color;
      fillCircle(c, item.x, item.y - 2 + bob, 21);
      c.globalAlpha = 1;
      drawFoodIcon(c, w.type, item.x, item.y - 4 + bob, 11);
      const k = freshness(w);
      c.fillStyle = 'rgba(42,26,20,.8)';
      c.fillRect(item.x - 14, item.y + 16, 28, 4);
      c.fillStyle = k > 0.5 ? '#7be05a' : k > 0.2 ? '#ffd23a' : '#ff5a3a';
      c.fillRect(item.x - 14, item.y + 16, 28 * k, 4);
    }
  }

  function drawChefSpot(world, vis, time) {
    const chef = world.chef;
    if (!chef.here || !vis(chef.x, chef.y, 80)) return;
    c.globalAlpha = 0.25 + 0.1 * Math.sin(time * 3);
    c.fillStyle = '#ffd23a';
    ellipsePath(c, chef.x, chef.y + 20, 70, 30);
    c.fill();
    c.globalAlpha = 1;
    drawChef(c, chef.x, chef.y, 24, time);
    outlinedText(c, `Chef · ${chef.uses} left`, chef.x, chef.y - 58, 15, '#fff', 'center');
  }

  // Treetops seen from above.
  function drawPalm(o, p) {
    const y = o.y - 10;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + o.x * 0.01;
      c.fillStyle = i % 2 ? p.top : p.light;
      ellipsePath(c, o.x + Math.cos(a) * o.r * 0.5, y + Math.sin(a) * o.r * 0.5, o.r * 0.56, o.r * 0.2, a);
      c.fill();
    }
    c.fillStyle = '#7a4a24';
    for (let i = 0; i < 3; i++) fillCircle(c, o.x + Math.cos(i * 2.1) * 6, y + Math.sin(i * 2.1) * 6, 6);
  }

  function drawPine(o, p) {
    const y = o.y - 10;
    for (const [k, color] of [[1, p.top], [0.62, p.light]]) {
      c.fillStyle = color;
      c.beginPath();
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU, q = o.r * k * (i % 2 ? 0.72 : 1);
        c.lineTo(o.x + Math.cos(a) * q, y + Math.sin(a) * q);
      }
      c.closePath();
      c.fill();
    }
  }

  // Solid props with their own look (see themes.js). The outline style is already set.
  const PROP_LOOKS = {
    hill(o, p) { // a grassy cone, brown on top
      c.fillStyle = '#6ea43c';
      fillCircle(c, o.x, o.y, o.c);
      c.stroke();
      c.fillStyle = p.base;
      fillCircle(c, o.x, o.y - o.c * 0.08, o.c * 0.78);
      c.fillStyle = p.top;
      fillCircle(c, o.x - o.c * 0.18, o.y - o.c * 0.28, o.c * 0.42);
    },
    hut(o, p) { // walls on stilts under a thatched roof
      const w = o.c * 2, h = o.c * 1.7, x = o.x - o.c, y = o.y - o.c * 0.85;
      c.fillStyle = p.base;
      c.fillRect(x + w * 0.12, y + h * 0.45, w * 0.76, h * 0.55);
      c.strokeRect(x + w * 0.12, y + h * 0.45, w * 0.76, h * 0.55);
      c.fillStyle = '#4a3220';
      c.fillRect(o.x - w * 0.08, y + h * 0.62, w * 0.16, h * 0.38);
      c.fillStyle = p.top;
      c.beginPath();
      c.moveTo(x - 4, y + h * 0.5);
      c.lineTo(o.x, y - h * 0.12);
      c.lineTo(x + w + 4, y + h * 0.5);
      c.closePath();
      c.fill();
      c.stroke();
      c.save();
      c.strokeStyle = 'rgba(60,40,20,.35)';
      c.lineWidth = 2;
      for (let i = 1; i < 4; i++) {
        c.beginPath();
        c.moveTo(o.x, y - h * 0.12);
        c.lineTo(x - 4 + (w + 8) * (i / 4), y + h * 0.5);
        c.stroke();
      }
      c.restore();
    },
    ruin(o, p) { // a broken stone church wall with an arch
      const w = o.c * 2, h = o.c * 1.7, x = o.x - o.c, y = o.y - o.c * 0.85;
      c.fillStyle = p.base;
      c.beginPath();
      c.moveTo(x, y + h);
      c.lineTo(x, y + h * 0.15);
      c.lineTo(x + w * 0.3, y);
      c.lineTo(x + w * 0.45, y + h * 0.18);
      c.lineTo(x + w * 0.7, y + h * 0.05);
      c.lineTo(x + w, y + h * 0.3);
      c.lineTo(x + w, y + h);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#3a2a22';
      c.beginPath();
      c.moveTo(o.x - w * 0.16, y + h);
      c.lineTo(o.x - w * 0.16, y + h * 0.55);
      c.arc(o.x, y + h * 0.55, w * 0.16, Math.PI, 0);
      c.lineTo(o.x + w * 0.16, y + h);
      c.closePath();
      c.fill();
      c.fillStyle = p.top;
      c.fillRect(x + 4, y + h * 0.35, w * 0.2, 5);
      c.fillRect(x + w * 0.72, y + h * 0.5, w * 0.2, 5);
    },
  };

  function drawProps(world, theme, vis) {
    for (const o of world.obstacles) {
      if (!vis(o.x, o.y, o.r + 20)) continue;
      const p = theme.props[o.prop];
      c.lineWidth = 3;
      c.strokeStyle = 'rgba(40,20,10,.55)';
      c.fillStyle = 'rgba(0,0,0,.2)';
      ellipsePath(c, o.x + 6, o.y + o.c * 0.6, o.c * 1.05, o.c * 0.5);
      c.fill();
      if (PROP_LOOKS[p.look]) PROP_LOOKS[p.look](o, p);
      else if (o.shape === 'crate') {
        c.fillStyle = p.base;
        roundRect(c, o.x - o.c, o.y - o.c * 0.85, o.c * 2, o.c * 1.7, 8);
        c.fill();
        c.stroke();
        c.fillStyle = p.top;
        c.fillRect(o.x - o.c + 3, o.y - o.c * 0.85 + 3, o.c * 2 - 6, o.c * 0.45);
      } else {
        c.fillStyle = p.base;
        fillCircle(c, o.x, o.y, o.c);
        c.stroke();
        if (o.shape === 'round') {
          c.fillStyle = p.top;
          fillCircle(c, o.x - o.c * 0.25, o.y - o.c * 0.28, o.c * 0.5);
        }
      }
    }
  }

  function drawWalls(world, theme, observer, vis) {
    for (const w of world.walls) {
      if (!vis(w.x + w.w / 2, w.y + w.h / 2, Math.max(w.w, w.h))) continue;
      const shimmer = w.fake && !w.found && observer && distXY(w.x + w.w / 2, w.y + w.h / 2, observer.x, observer.y) < 140;
      c.globalAlpha = w.fake && w.found ? 0.4 : shimmer ? 0.85 : 1;
      c.fillStyle = 'rgba(0,0,0,.18)';
      c.fillRect(w.x + 5, w.y + 7, w.w, w.h);
      c.fillStyle = theme.wall.color;
      roundRect(c, w.x, w.y, w.w, w.h, 6);
      c.fill();
      c.fillStyle = theme.wall.top;
      c.fillRect(w.x + 4, w.y + 4, w.w - 8, Math.min(w.h, w.w) * 0.35);
      c.lineWidth = 3;
      c.strokeStyle = 'rgba(40,20,10,.55)';
      if (w.fake && w.found) c.setLineDash([8, 6]);
      roundRect(c, w.x, w.y, w.w, w.h, 6);
      c.stroke();
      c.setLineDash([]);
    }
    c.globalAlpha = 1;
  }

  function drawFighters(world, fx, viewerId, observer, vis, time) {
    const list = world.fighters.filter((f) => f.alive && vis(f.x, f.y, 60) && canSee(observer, f)).sort((a, b) => a.y - b.y);
    for (const f of list) {
      const lift = leapHeight(f) * 60;
      const walk = f.moving && !f.motion ? Math.abs(Math.sin(time * 12 + f.id)) * 3 : 0;
      const squash = isRolling(f) ? 0.7 + 0.1 * Math.sin(time * 40) : f.eating ? 1 + 0.08 * Math.sin(time * 30) : 1 + 0.025 * Math.sin(time * 3 + f.id);
      if (lift) {
        c.fillStyle = 'rgba(0,0,0,.2)';
        ellipsePath(c, f.x, f.y + f.r * 0.88, f.r * 0.8, f.r * 0.25);
        c.fill();
      }
      if (f.id === viewerId) {
        c.strokeStyle = '#ffd23a';
        c.lineWidth = 3;
        ellipsePath(c, f.x, f.y + f.r * 0.88, f.r * 1.1, f.r * 0.42);
        c.stroke();
      }
      c.globalAlpha = f.hidden ? 0.5 : 1;
      drawAnimal(c, f.animal, f.x, f.y - walk - lift, f.r, f.angle, {
        food: activeWeapon(f)?.type ?? null, swing: f.swing, flash: f.flash, squash, armor: f.armor,
        blink: (time + f.id * 1.37) % 3.3 < 0.12,
      });
      c.globalAlpha = 1;
      if (hasStatus(f, 'shield')) {
        c.strokeStyle = 'rgba(120,220,255,.8)';
        c.lineWidth = 3;
        fillCircleStroke(f.x, f.y - lift, f.r + 9);
      }
      if (hasStatus(f, 'chilled')) {
        c.fillStyle = 'rgba(160,220,255,.35)';
        fillCircle(c, f.x, f.y - lift, f.r + 3);
      }
      if (hasStatus(f, 'burn')) {
        for (let i = 0; i < 3; i++) {
          c.fillStyle = i % 2 ? '#ffd23a' : '#ff5a1f';
          fillCircle(c, f.x + (i - 1) * f.r * 0.55, f.y - f.r * 0.9 - lift - Math.abs(Math.sin(time * 9 + i * 2)) * 8, 5 - i % 2);
        }
      }
      if (hasStatus(f, 'stun')) {
        c.fillStyle = '#ffd23a';
        for (let i = 0; i < 3; i++) {
          const a = time * 5 + (i * TAU) / 3;
          fillCircle(c, f.x + Math.cos(a) * f.r * 0.8, f.y - f.r * 1.3 - lift + Math.sin(a) * 5, 4);
        }
      }
    }
  }

  function fillCircleStroke(x, y, r) {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.stroke();
  }

  function drawShots(world, vis, time) {
    for (const s of world.shots) {
      if (!vis(s.x, s.y, 40)) continue;
      const food = FOODS[s.food], spin = (SPIN[s.food] || 0) * time;
      if (food.kind === 'lob') {
        const h = Math.sin(Math.PI * Math.min(1, s.travelled / s.maxDist)) * (s.food === 'kernel' ? 30 : 70);
        c.fillStyle = 'rgba(0,0,0,.25)';
        ellipsePath(c, s.x, s.y + 6, s.r, s.r * 0.4);
        c.fill();
        drawFood(c, s.food, s.x, s.y - h, s.r, spin);
      } else if (s.food === 'boba') {
        c.fillStyle = '#3b2a22';
        fillCircle(c, s.x, s.y, s.r);
      } else if (s.food === 'chili') {
        const grow = 1 + s.travelled / 120;
        c.fillStyle = 'rgba(255,90,31,.75)';
        fillCircle(c, s.x, s.y, s.r * grow);
        c.fillStyle = 'rgba(255,210,58,.85)';
        fillCircle(c, s.x, s.y, s.r * grow * 0.5);
      } else if (s.food === 'seeds') {
        c.fillStyle = '#2a1a14';
        ellipsePath(c, s.x, s.y, s.r * 1.5, s.r * 0.8, Math.atan2(s.dy, s.dx));
        c.fill();
      } else if (s.food === 'hotdog') {
        drawFood(c, 'hotdog', s.x, s.y, s.r, Math.atan2(s.dy, s.dx));
      } else {
        drawFood(c, s.food, s.x, s.y, s.r, spin);
        if (food.kind === 'sticky' && Math.sin(time * (s.fuse < 0.6 ? 40 : 14)) > 0) {
          c.fillStyle = '#ff3a2a';
          fillCircle(c, s.x, s.y - s.r, 4);
        }
      }
    }
  }

  function drawEffects(fx) {
    for (const p of fx.particles) {
      c.globalAlpha = Math.min(1, p.life * 2.5);
      c.fillStyle = p.color;
      fillCircle(c, p.x, p.y, p.size);
    }
    c.globalAlpha = 1;
    c.lineCap = 'round';
    for (const l of fx.lines) {
      c.strokeStyle = l.color || '#ff7eb6';
      c.lineWidth = l.width || 8;
      c.beginPath();
      c.moveTo(l.x, l.y);
      c.lineTo(l.tx, l.ty);
      c.stroke();
    }
    for (const r of fx.rings) {
      c.globalAlpha = r.life / 0.35;
      c.strokeStyle = r.color;
      c.lineWidth = 4;
      fillCircleStroke(r.x, r.y, r.r * (1.2 - r.life / 0.35));
    }
    c.globalAlpha = 1;
  }

  function drawCover(world, theme, observer, vis) {
    for (const b of world.cover) {
      if (!vis(b.x, b.y, b.r + 20)) continue;
      c.globalAlpha = observer && distXY(observer.x, observer.y, b.x, b.y) < b.r ? 0.45 : 0.95;
      c.fillStyle = theme.cover.color;
      for (const [px, py, pr] of b.puffs) fillCircle(c, b.x + px, b.y + py, pr);
      c.fillStyle = theme.cover.light;
      for (const [px, py, pr] of b.puffs) fillCircle(c, b.x + px - pr * 0.2, b.y + py - pr * 0.25, pr * 0.6);
      c.fillStyle = theme.cover.dots;
      for (const [px, py] of b.puffs) fillCircle(c, b.x + px * 0.7, b.y + py * 0.7 + 4, 3.5);
    }
    c.globalAlpha = 1;
  }

  function drawCanopies(world, theme, observer, vis) {
    for (const o of world.obstacles) {
      if (o.shape !== 'tree' || !vis(o.x, o.y, o.r + 20)) continue;
      const p = theme.props[o.prop];
      c.globalAlpha = observer && distXY(observer.x, observer.y, o.x, o.y) < o.r + 10 ? 0.4 : 0.96;
      if (p.look === 'palm') drawPalm(o, p);
      else if (p.look === 'pine') drawPine(o, p);
      else {
        c.fillStyle = p.top;
        fillCircle(c, o.x, o.y - 10, o.r);
        c.fillStyle = p.light;
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU + o.x;
          fillCircle(c, o.x + Math.cos(a) * o.r * 0.45, o.y - 10 + Math.sin(a) * o.r * 0.45, o.r * 0.3);
        }
      }
    }
    c.globalAlpha = 1;
  }

  function drawLabels(world, viewerId, observer, vis) {
    for (const f of world.fighters) {
      if (!f.alive || f.id === viewerId || !vis(f.x, f.y, 40) || !canSee(observer, f)) continue;
      const y = f.y - f.r - 16 - leapHeight(f) * 60;
      outlinedText(c, f.name || f.animal.name, f.x, y, 13, '#fff', 'center');
      c.fillStyle = '#2a1a14';
      c.fillRect(f.x - 20, y + 4, 40, 6);
      c.fillStyle = f.hp / f.maxHp > 0.35 ? '#7be05a' : '#ff5a3a';
      c.fillRect(f.x - 19, y + 5, 38 * Math.max(0, f.hp / f.maxHp), 4);
    }
  }

  function drawStorm(world, view, time) {
    const { ring } = world;
    c.beginPath();
    c.rect(view.x, view.y, view.w, view.h);
    c.arc(ring.x, ring.y, Math.max(1, ring.r), 0, TAU, true);
    c.fillStyle = 'rgba(70,24,8,.4)';
    c.fill();
    c.strokeStyle = '#2a1208';
    c.setLineDash([4, 10]);
    for (const [extra, width, speed] of [[0, 7, -40], [11, 5, 30]]) {
      c.lineWidth = width;
      c.lineDashOffset = time * speed;
      fillCircleStroke(ring.x, ring.y, ring.r + extra);
    }
    c.setLineDash([]);
    c.lineDashOffset = 0;
  }

  return { draw };
}
