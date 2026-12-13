/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Tiny synthesized sound effects (no sound files to download).
// Browsers only allow sound after a tap or click, so unlock() runs on the first one.
import { distXY } from '../shared/math.js';
import { load, save } from '../shared/storage.js';
import { options } from '../shared/options.js';

// frequency, seconds, wave, volume, pitch slide, and how loud a crunch of noise under it is
const SOUNDS = {
  throw: [520, 0.06, 'triangle', 0.025, 0.6], spray: [900, 0.05, 'triangle', 0.015, 0.7],
  swing: [220, 0.1, 'sawtooth', 0.03, 0.5], hit: [170, 0.12, 'square', 0.04, 0.45],
  boom: [90, 0.35, 'sawtooth', 0.07, 0.3], combo: [130, 0.32, 'square', 0.06, 0.35, 0.5], ko: [300, 0.4, 'square', 0.05, 0.25],
  pickup: [660, 0.1, 'triangle', 0.05, 1.6], heal: [520, 0.18, 'sine', 0.06, 1.8],
  munch: [140, 0.15, 'square', 0.03, 0.8], dash: [300, 0.12, 'triangle', 0.04, 2],
  good: [520, 0.25, 'sine', 0.06, 2], bad: [400, 0.3, 'sawtooth', 0.04, 0.4],
  skill: [380, 0.2, 'triangle', 0.05, 1.5], secret: [700, 0.35, 'sine', 0.05, 1.5],
  block: [900, 0.08, 'square', 0.03, 0.9], break: [260, 0.15, 'sawtooth', 0.03, 0.5],
  thud: [120, 0.14, 'square', 0.05, 0.35, 0.06], backstab: [640, 0.18, 'sawtooth', 0.045, 0.3, 0.05],
  hurt: [95, 0.2, 'sawtooth', 0.05, 0.5, 0.05], tick: [1250, 0.04, 'square', 0.022, 1],
  splatted: [440, 0.4, 'triangle', 0.06, 2.4],
};
const EARSHOT = 750;

export function createAudio() {
  let ctx = null;
  let muted = load('muted', false) === true, noise = null;
  return {
    get muted() { return muted; },
    unlock() {
      try {
        ctx ||= new AudioContext();
        ctx.resume();
      } catch { /* no audio available */ }
    },
    toggleMute() {
      muted = !muted;
      save('muted', muted);
      return muted;
    },
    /** Plays a sound; with x/y and a listener, only if it's close enough to hear. */
    play(name, x, y, listener) {
      const s = SOUNDS[name];
      if (!ctx || muted || !s || options.volume <= 0 || (x !== undefined && listener && distXY(x, y, listener.x, listener.y) > EARSHOT)) return;
      const [freq, len, type, loud, slide] = s, t = ctx.currentTime, vol = loud * options.volume;
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + len);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + len);
      if (!s[5]) return;
      // a short burst of noise under the tone makes an impact crunch
      if (!noise) {
        noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource(), ng = ctx.createGain();
      src.buffer = noise;
      ng.gain.setValueAtTime(s[5] * options.volume, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(len, 0.2));
      src.connect(ng).connect(ctx.destination);
      src.start(t);
      src.stop(t + Math.min(len, 0.2));
    },
  };
}
