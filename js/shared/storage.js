/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The only place the game touches browser storage. It keeps game settings only
// (chosen animal or Random, role tab, map, difficulty, wins, Food Toss high score, mute, and the Settings
// screen's volume, look speed, shake, keys, touch layout and tips), never anything personal, and it
// fails quietly when storage is blocked.
const PREFIX = 'foodfight.';

export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage unavailable: settings just won't be remembered */
  }
}
