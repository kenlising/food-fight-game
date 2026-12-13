/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The player's preferences: sound volume, how fast the view turns, screen shake, key bindings,
// the touch layout (left- or right-handed, button size), colour-blind shapes and the first-match tips. Loaded once and
// checked (storage can hold anything), saved whenever one changes. Nothing personal is kept.
import { load, save } from './storage.js';

/** Every action you can put on a key, with its default. */
export const ACTIONS = [
  { id: 'up', label: 'Move up / forward', key: 'KeyW' },
  { id: 'down', label: 'Move down / back', key: 'KeyS' },
  { id: 'left', label: 'Move left', key: 'KeyA' },
  { id: 'right', label: 'Move right', key: 'KeyD' },
  { id: 'dash', label: 'Dash / jump', key: 'Space' },
  { id: 'skill', label: 'Skill', key: 'KeyQ' },
  { id: 'ult', label: 'Ultimate', key: 'KeyX' },
  { id: 'eat', label: 'Eat', key: 'KeyF' },
  { id: 'grab', label: 'Swap / revive / chef', key: 'KeyE' },
  { id: 'drop', label: 'Drop food', key: 'KeyG' },
  { id: 'slot1', label: 'Food slot 1', key: 'Digit1' },
  { id: 'slot2', label: 'Food slot 2', key: 'Digit2' },
  { id: 'cycle', label: 'Next food', key: 'KeyR' },
  { id: 'ping', label: 'Ping', key: 'KeyZ' },
  { id: 'lead', label: 'Pass the lead', key: 'KeyL' },
  { id: 'split', label: 'Go solo / rejoin', key: 'KeyB' },
];
/** Keys that always do the same thing: pause, mute, and the arrows (move, or turn in third and first person). */
export const FIXED_KEYS = ['Escape', 'KeyP', 'KeyM', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
export const DEFAULT_KEYS = Object.freeze(Object.fromEntries(ACTIONS.map((a) => [a.id, a.key])));
export const TOUCH_SIZES = { small: 0.85, normal: 1, large: 1.2 };
const RANGE = { volume: [0, 1], sensitivity: [0.3, 3] };
const KEY_CODE = /^[A-Za-z0-9]{1,24}$/;

/** A key code anyone can bind: a plain name, not one of the fixed keys. */
export const bindable = (code) => typeof code === 'string' && KEY_CODE.test(code) && !FIXED_KEYS.includes(code);

/** Saved key bindings, or the defaults if anything about them is off (missing, odd or doubled up). */
export function cleanKeys(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_KEYS };
  const out = {}, used = new Set();
  for (const { id } of ACTIONS) {
    const code = raw[id];
    if (!bindable(code) || used.has(code)) return { ...DEFAULT_KEYS };
    out[id] = code;
    used.add(code);
  }
  return out;
}

const number = (v, [lo, hi], fallback) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback);

export function cleanOptions(raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  return {
    volume: number(o.volume, RANGE.volume, 1),
    sensitivity: number(o.sensitivity, RANGE.sensitivity, 1),
    shake: o.shake !== false,
    keys: cleanKeys(o.keys),
    hand: o.hand === 'left' ? 'left' : 'right',
    touchSize: typeof o.touchSize === 'string' && Object.hasOwn(TOUCH_SIZES, o.touchSize) ? o.touchSize : 'normal',
    tips: o.tips !== false, // show the first-match tips (they turn themselves off once finished)
    colorAssist: o.colorAssist === true, // shapes as well as colours (teammate marker, notched bars...); off unless chosen
  };
}

export const options = cleanOptions(load('options', null));
const listeners = [];

/** Changes one preference (checked like a saved one), saves, and tells whoever is listening. */
export function setOption(key, value) {
  Object.assign(options, cleanOptions({ ...options, [key]: value }));
  save('options', options);
  for (const fn of listeners) fn(options);
}
export const onOptions = (fn) => listeners.push(fn);

/** Puts an action on a key. If another action had that key, the two swap, so no key does two things. */
export function bindKey(action, code) {
  if (!bindable(code) || !Object.hasOwn(DEFAULT_KEYS, action)) return false;
  const keys = { ...options.keys }, other = Object.keys(keys).find((a) => keys[a] === code);
  if (other) keys[other] = keys[action];
  keys[action] = code;
  setOption('keys', keys);
  return true;
}

/** The action on a key, or undefined. */
export const actionFor = (code) => ACTIONS.find((a) => options.keys[a.id] === code)?.id;

const NAMES = {
  Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl',
  AltLeft: 'Alt', AltRight: 'Right Alt', Tab: 'Tab', Enter: 'Enter', Backspace: 'Backspace', CapsLock: 'Caps Lock',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']',
  Minus: '-', Equal: '=', Backquote: '`',
};
/** A short name for a key code, as printed on a key: KeyQ is "Q", Digit1 is "1". */
export function keyLabel(code) {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  return NAMES[code] || code;
}
/** The label for the key an action is on right now. */
export const keyOf = (action) => keyLabel(options.keys[action]);
