/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Turns keyboard, mouse and touch into an intent for the player's animal.
// Touch: drag on the left half to move, drag on the right half to aim and attack;
// the on-screen buttons call press() for everything else.
import { blankIntent } from '../core/intent.js';
import { FIGHTER } from '../core/config.js';
import { screenToWorld } from '../render/camera.js';
import { clamp, distXY } from '../shared/math.js';

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const ACTION_KEYS = { Space: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash', KeyQ: 'skill', KeyX: 'ult', KeyE: 'grab', KeyG: 'drop', KeyF: 'eat', KeyR: 'cycle' };
const SLOT_KEYS = { Digit1: 0, Digit2: 1 };
export const STICK = { radius: 56, deadzone: 10, aimDeadzone: 16 };

export function createControls({ surface, isPlaying, onPause, onMute, onTouchMode }) {
  const keys = new Set(), mouse = { x: 0, y: 0, down: false }, sticks = { move: null, aim: null };
  let pressed = {}, slot = -1, touchMode = false;

  const local = (e) => {
    const b = surface.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  };
  const setTouch = (on) => {
    if (on === touchMode) return;
    touchMode = on;
    onTouchMode(on);
  };
  const press = (action) => (pressed[action] = true);
  const pickSlot = (i) => (slot = i);

  addEventListener('keydown', (e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') return onPause();
    if (!isPlaying()) return;
    if (e.code in MOVE_KEYS || e.code in ACTION_KEYS) e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code in ACTION_KEYS) pressed[ACTION_KEYS[e.code]] = true;
    if (e.code in SLOT_KEYS) slot = SLOT_KEYS[e.code];
    if (e.code === 'KeyM') onMute();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('mouseup', () => (mouse.down = false));

  surface.addEventListener('mousemove', (e) => {
    Object.assign(mouse, local(e));
    setTouch(false);
  });
  surface.addEventListener('mousedown', (e) => {
    Object.assign(mouse, local(e));
    if (e.button === 0) mouse.down = true;
    if (e.button === 2) pressed.skill = true;
  });
  surface.addEventListener('contextmenu', (e) => e.preventDefault());
  surface.addEventListener('wheel', (e) => {
    if (isPlaying()) pressed.cycle = true;
    e.preventDefault();
  }, { passive: false });

  surface.addEventListener('touchstart', (e) => {
    e.preventDefault();
    setTouch(true);
    const half = surface.clientWidth / 2;
    for (const t of e.changedTouches) {
      const p = local(t), stick = { id: t.identifier, sx: p.x, sy: p.y, x: p.x, y: p.y };
      if (p.x < half && !sticks.move) sticks.move = stick;
      else if (!sticks.aim) sticks.aim = stick;
    }
  }, { passive: false });
  surface.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      for (const stick of [sticks.move, sticks.aim]) if (stick?.id === t.identifier) Object.assign(stick, local(t));
    }
  }, { passive: false });
  const release = (e) => {
    for (const t of e.changedTouches) {
      if (sticks.move?.id === t.identifier) sticks.move = null;
      if (sticks.aim?.id === t.identifier) sticks.aim = null;
    }
  };
  surface.addEventListener('touchend', release);
  surface.addEventListener('touchcancel', release);

  /** Builds this step's intent; one-shot presses are used up by the first read. */
  function read(cam, me) {
    const it = blankIntent(me.angle, me.aimDist);
    for (const code of keys) {
      const d = MOVE_KEYS[code];
      if (d) [it.mx, it.my] = [it.mx + d[0], it.my + d[1]];
    }
    it.mx = clamp(it.mx, -1, 1);
    it.my = clamp(it.my, -1, 1);
    const mv = sticks.move;
    if (mv) {
      const dx = mv.x - mv.sx, dy = mv.y - mv.sy, len = Math.hypot(dx, dy);
      if (len > STICK.deadzone) [it.mx, it.my] = [dx / Math.max(len, STICK.radius), dy / Math.max(len, STICK.radius)];
    }
    const aim = sticks.aim;
    if (aim) {
      const dx = aim.x - aim.sx, dy = aim.y - aim.sy, len = Math.hypot(dx, dy);
      if (len > STICK.aimDeadzone) {
        it.angle = Math.atan2(dy, dx);
        it.aimDist = clamp(len * 4, 100, 470);
        it.fire = true;
      }
    } else if (touchMode) {
      if (it.mx || it.my) it.angle = Math.atan2(it.my, it.mx);
    } else {
      const p = screenToWorld(cam, mouse.x, mouse.y);
      it.angle = Math.atan2(p.y - me.y, p.x - me.x);
      it.aimDist = distXY(p.x, p.y, me.x, me.y);
      it.fire = mouse.down;
    }
    for (const action of ['dash', 'skill', 'ult', 'grab', 'drop', 'eat']) it[action] = Boolean(pressed[action]);
    it.slot = pressed.cycle ? (me.active + 1) % FIGHTER.slots : slot;
    pressed = {};
    slot = -1;
    return it;
  }

  function reset() {
    keys.clear();
    mouse.down = false;
    sticks.move = sticks.aim = null;
    pressed = {};
    slot = -1;
  }

  return { read, reset, press, pickSlot, sticks, get touchMode() { return touchMode; } };
}
