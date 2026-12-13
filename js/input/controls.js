/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Turns keyboard, mouse and touch into an intent for the player's animal.
// Top view: WASD moves across the screen and the mouse aims. Touch: drag on the left half to
// move, drag on the right half to aim and attack.
// Third and first person ("pov"): you steer by where you look. W/S go forward and back, A/D
// step sideways, the arrow keys turn (a tap turns a little, holding turns faster), and after a
// click on the game the mouse turns you. Touch: the left thumb moves, dragging on the right
// half looks around, and the Throw button attacks. "Up" means "forward", so the keys are turned
// into a direction on the field using the way you look; the game rules don't change.
// The keys can be changed in Settings, and left-handed touch swaps the two halves.
// The on-screen buttons call press() for everything else.
import { blankIntent } from '../core/intent.js';
import { FIGHTER } from '../core/config.js';
import { screenToWorld } from '../render/camera.js';
import { clamp, distXY } from '../shared/math.js';
import { options, actionFor } from '../shared/options.js';

export const LOOK = {
  mouse: 0.0024, // radians turned per pixel of mouse movement
  touch: 0.008, // per pixel dragged
  turn: [1.4, 4.2], // keyboard turning speed (radians a second): at first, and after holding
  turnRamp: 0.35, // seconds of holding to reach full speed
  pitch: [-0.35, 0.3], // how far you can look down and up
};
const TURN_KEYS = { ArrowLeft: -1, ArrowRight: 1 };
// The arrow keys always move (and in third and first person, left and right turn instead);
// everything else is on the keys picked in Settings (shared/options.js).
const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const MOVES = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const PRESSES = ['dash', 'skill', 'ult', 'grab', 'drop', 'eat', 'cycle', 'ping', 'lead', 'split'];
/** Which way a key moves you, or null. */
function moveFor(code, pov) {
  if (pov && TURN_KEYS[code]) return null;
  return ARROWS[code] || MOVES[actionFor(code)] || null;
}

/** Turns (strafe right, screen down) into a field direction for someone looking along yaw. */
export function steer(sx, sy, yaw) {
  const fwd = -sy, c = Math.cos(yaw), s = Math.sin(yaw);
  return [fwd * c - sx * s, fwd * s + sx * c];
}

const PING_AHEAD = 420; // where a ping goes when it isn't aimed with the mouse
const SLOT_ACTIONS = { slot1: 0, slot2: 1 };
export const STICK = { radius: 56, deadzone: 10, aimDeadzone: 16 };

export function createControls({ surface, isPlaying, onPause, onMute, onTouchMode }) {
  const keys = new Set(), mouse = { x: 0, y: 0, down: false }, sticks = { move: null, aim: null };
  let pressed = {}, slot = -1, touchMode = matchMedia('(pointer: coarse)').matches, view = 'top', fireHeld = false;
  const look = { yaw: 0, pitch: 0, held: 0 }; // held: how long a turn key has been down
  const pov = () => view !== 'top';
  const locked = () => document.pointerLockElement === surface;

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
  let mapSpot = null, pingedMap = false; // a spot tapped on the minimap, pinged on the next read
  const pingAt = (x, y) => {
    pressed.ping = true;
    mapSpot = { x, y };
  };
  const pickSlot = (i) => (slot = i);

  addEventListener('keydown', (e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') return onPause();
    if (!isPlaying()) return;
    const action = actionFor(e.code);
    if (action || ARROWS[e.code]) e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    if (PRESSES.includes(action)) pressed[action] = true;
    if (action in SLOT_ACTIONS) slot = SLOT_ACTIONS[action];
    if (e.code === 'KeyM') onMute();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('mouseup', () => (mouse.down = false));

  surface.addEventListener('mousemove', (e) => {
    Object.assign(mouse, local(e));
    if (!e.sourceCapabilities?.firesTouchEvents) setTouch(false); // phones send a pretend mouse move after a tap
    if (pov() && locked()) {
      const k = LOOK.mouse * options.sensitivity;
      look.yaw += e.movementX * k;
      look.pitch = clamp(look.pitch - e.movementY * k, ...LOOK.pitch);
    }
  });
  surface.addEventListener('mousedown', (e) => {
    Object.assign(mouse, local(e));
    if (pov() && !locked() && isPlaying()) {
      // the first click captures the mouse for looking around; it doesn't throw (but in the balloon it jumps)
      surface.requestPointerLock?.()?.catch?.(() => {});
      pressed.click = true;
      return;
    }
    if (e.button === 0) mouse.down = true;
    if (e.button === 1) {
      e.preventDefault();
      pressed.ping = true;
    }
    if (e.button === 2) pressed.skill = true;
  });
  // Escape gives the mouse back (the browser does that itself), so pause rather than keep running blind.
  document.addEventListener('pointerlockchange', () => {
    if (!locked()) mouse.down = false;
    if (!locked() && pov() && isPlaying() && !touchMode) onPause();
  });
  surface.addEventListener('contextmenu', (e) => e.preventDefault());
  surface.addEventListener('wheel', (e) => {
    if (isPlaying()) pressed.cycle = true;
    e.preventDefault();
  }, { passive: false });

  surface.addEventListener('touchstart', (e) => {
    e.preventDefault();
    setTouch(true);
    const half = surface.clientWidth / 2, lefty = options.hand === 'left'; // left-handed: move on the right, aim on the left
    for (const t of e.changedTouches) {
      const p = local(t), stick = { id: t.identifier, sx: p.x, sy: p.y, x: p.x, y: p.y };
      if ((p.x < half) !== lefty && !sticks.move) sticks.move = stick;
      else if (!sticks.aim) sticks.aim = stick;
    }
  }, { passive: false });
  surface.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const aim = sticks.aim;
      if (pov() && aim?.id === t.identifier) {
        // dragging on the right looks around, from wherever the finger last was
        const p = local(t);
        const k = LOOK.touch * options.sensitivity;
        look.yaw += (p.x - aim.x) * k;
        look.pitch = clamp(look.pitch - (p.y - aim.y) * k * 0.6, ...LOOK.pitch);
        Object.assign(aim, p);
        continue;
      }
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

  /** pov views: turning keys, then the look direction becomes the aim; movement turns with it. */
  function readPov(it, me, dt) {
    let turn = 0;
    for (const code of keys) turn += TURN_KEYS[code] || 0;
    look.held = turn ? look.held + dt : 0;
    look.yaw += turn * (LOOK.turn[0] + (LOOK.turn[1] - LOOK.turn[0]) * Math.min(1, look.held / LOOK.turnRamp)) * options.sensitivity * dt;
    [it.mx, it.my] = steer(it.mx, it.my, look.yaw);
    it.angle = look.yaw;
    it.fire = fireHeld || (mouse.down && locked());
  }

  /** Builds this step's intent; one-shot presses are used up by the first read. dt: seconds since the last read. */
  function read(cam, me, dt = 1 / 60) {
    const it = blankIntent(me.angle, me.aimDist);
    for (const code of keys) {
      const d = moveFor(code, pov());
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
    if (pov()) readPov(it, me, dt);
    else if (aim) {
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
    for (const action of ['dash', 'skill', 'ult', 'grab', 'drop', 'eat', 'ping', 'lead', 'split']) it[action] = Boolean(pressed[action]);
    pingedMap = Boolean(it.ping && mapSpot);
    if (it.ping) {
      // a tap on the minimap pings that spot; the mouse points at it in the top view; in the air in
      // third or first person it's the ground under the crosshair; otherwise a little way ahead of you
      const ahead = { x: me.x + Math.cos(it.angle) * PING_AHEAD, y: me.y + Math.sin(it.angle) * PING_AHEAD };
      const p = mapSpot || (!pov() && !touchMode ? screenToWorld(cam, mouse.x, mouse.y) : me.air && pov() && cam.toWorld ? cam.toWorld(cam.width / 2, cam.height / 2) : ahead);
      [it.pingX, it.pingY] = [p.x, p.y];
    }
    mapSpot = null;
    if (pressed.click && me.air?.phase === 'ride') it.dash = true;
    it.slot = pressed.cycle ? (me.active + 1) % FIGHTER.slots : slot;
    pressed = {};
    slot = -1;
    return it;
  }

  function reset() {
    keys.clear();
    mouse.down = fireHeld = false;
    look.held = 0;
    sticks.move = sticks.aim = null;
    pressed = {};
    slot = -1;
  }

  /** Switches between 'top', 'third' and 'first', looking along yaw. */
  function setView(next, yaw = look.yaw) {
    view = next;
    look.yaw = yaw;
    look.pitch = 0;
    if (!pov() && locked()) document.exitPointerLock();
  }
  const releaseMouse = () => locked() && document.exitPointerLock();

  return {
    read, reset, press, pickSlot, pingAt, sticks, look, setView, releaseMouse,
    /** Did the last read's ping come from the minimap (so it shouldn't be moved onto a rival)? */
    get pingedMap() { return pingedMap; },
    holdFire: (on) => (fireHeld = on),
    get touchMode() { return touchMode; },
    get view() { return view; },
    get mouseCaptured() { return locked(); },
  };
}
