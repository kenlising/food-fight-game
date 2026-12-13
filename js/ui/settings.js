/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The Settings screen: sound volume, look sensitivity, screen shake, the first-match tips,
// the touch layout, and the keys. Opens over the menu or the pause screen. Built from plain
// elements with text only (never HTML).
import { byId, el } from '../shared/dom.js';
import { ACTIONS, TOUCH_SIZES, options, setOption, bindKey, keyLabel, keyOf, onOptions, bindable, DEFAULT_KEYS } from '../shared/options.js';
import { buildChoice } from './menu.js';

/** Puts each key's current name on every <kbd data-key="action"> on the page. */
export function showKeyLabels(root = document) {
  for (const k of root.querySelectorAll('kbd[data-key]')) {
    const text = keyOf(k.dataset.key);
    if (k.textContent !== text) k.textContent = text;
  }
}

/** Applies the page-wide preferences: which hand the touch buttons sit under, how big they are, and colour-blind shapes. */
export function applyTouchLayout() {
  document.body.classList.toggle('lefty', options.hand === 'left');
  document.body.classList.toggle('cb', options.colorAssist); // colour-blind shapes in the page's own styles
  document.body.style.setProperty('--touch-k', String(TOUCH_SIZES[options.touchSize]));
}

function slider(id, label, min, max, value, onInput) {
  const out = el('output', { for: id, text: `${value}%` });
  const input = el('input', { type: 'range', id, min: String(min), max: String(max), step: '5', value: String(value) });
  input.addEventListener('input', () => {
    out.textContent = `${input.value}%`;
    onInput(Number(input.value) / 100);
  });
  return el('div', { class: 'pref' }, [el('label', { for: id, text: label }), el('div', { class: 'pref-row' }, [input, out])]);
}

function choice(label, options, selected, onPick) {
  const segs = el('div', { class: 'segs', role: 'group', 'aria-label': label });
  buildChoice(segs, options, selected, onPick);
  return el('div', { class: 'pref' }, [el('h3', { text: label }), segs]);
}

/**
 * onTest: plays a sound at the new volume. Returns { open, close, isOpen }.
 * While a key button waits for a key, every key press goes to it (Escape cancels).
 */
export function createSettings({ onTest }) {
  const screen = byId('options'), body = byId('optionsBody');
  let waiting = null; // { action, button } while a key button listens for a key
  let onClosed = null;

  const keyRows = ACTIONS.map((a) => {
    const button = el('button', { type: 'button', class: 'seg key-btn', 'aria-label': `${a.label}: change key` });
    button.addEventListener('click', () => listen(a.id, button));
    return { id: a.id, button, row: el('li', {}, [el('span', { text: a.label }), button]) };
  });
  const showKeys = () => {
    for (const r of keyRows) r.button.textContent = waiting?.action === r.id ? 'Press a key…' : keyLabel(options.keys[r.id]);
    showKeyLabels();
  };
  function listen(action, button) {
    waiting = { action, button };
    showKeys();
  }

  const note = el('p', { class: 'map-info', text: 'Esc, P, M and the arrow keys stay as they are. Picking a key that is already used swaps the two.' });
  const reset = el('button', { type: 'button', class: 'btn alt small-btn', text: 'Reset keys' });
  reset.addEventListener('click', () => {
    waiting = null;
    setOption('keys', { ...DEFAULT_KEYS });
    showKeys();
  });

  body.replaceChildren(
    el('section', { class: 'pref-group' }, [
      el('h3', { text: 'Sound and view' }),
      slider('optVolume', 'Sound volume', 0, 100, Math.round(options.volume * 100), (v) => {
        setOption('volume', v);
        onTest();
      }),
      slider('optSense', 'Look sensitivity (third and first person)', 30, 300, Math.round(options.sensitivity * 100), (v) => setOption('sensitivity', v)),
      choice('Screen shake', [{ id: 'on', label: 'On' }, { id: 'off', label: 'Off' }], options.shake ? 'on' : 'off', (id) => setOption('shake', id === 'on')),
      choice('Colour-blind shapes', [{ id: 'on', label: 'On' }, { id: 'off', label: 'Off' }], options.colorAssist ? 'on' : 'off', (id) => setOption('colorAssist', id === 'on')),
      el('p', { class: 'map-info', text: 'Adds shapes so nothing depends on colour alone: a ▼ over teammates, notched health bars with a ! when low, striped low health, triangle rivals on the minimap and a ring round a splat.' }),
      choice('Tips for your first match', [{ id: 'on', label: 'Show' }, { id: 'off', label: 'Hide' }], options.tips ? 'on' : 'off', (id) => setOption('tips', id === 'on')),
    ]),
    el('section', { class: 'pref-group' }, [
      el('h3', { text: 'Touch screens' }),
      choice('Hand', [{ id: 'right', label: 'Right-handed' }, { id: 'left', label: 'Left-handed' }], options.hand, (id) => setOption('hand', id)),
      el('p', { class: 'map-info', text: 'Left-handed puts the buttons on the left: drag the right side to move and the left side to aim.' }),
      choice('Button size', [{ id: 'small', label: 'Small' }, { id: 'normal', label: 'Normal' }, { id: 'large', label: 'Large' }], options.touchSize, (id) => setOption('touchSize', id)),
    ]),
    el('section', { class: 'pref-group keys-group' }, [
      el('h3', { text: 'Keys' }),
      el('ul', { class: 'key-list' }, keyRows.map((r) => r.row)),
      note,
      reset,
    ]),
  );
  showKeys();
  onOptions(applyTouchLayout);

  // a key button waiting for a key gets the next press before the game sees it
  addEventListener('keydown', (e) => {
    if (screen.hidden) return;
    if (waiting) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code !== 'Escape' && bindable(e.code)) bindKey(waiting.action, e.code);
      const { button } = waiting;
      waiting = null;
      showKeys();
      button.focus();
      return;
    }
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    }
  }, { capture: true });

  byId('optionsDone').addEventListener('click', () => close());

  function open(then) {
    onClosed = then || null;
    waiting = null;
    showKeys();
    screen.hidden = false;
    byId('optionsDone').focus();
  }
  function close() {
    if (screen.hidden) return;
    waiting = null;
    screen.hidden = true;
    onClosed?.();
  }
  return { open, close, get isOpen() { return !screen.hidden; } };
}
