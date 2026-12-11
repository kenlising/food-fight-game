/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Starts the game and runs the frame loop. It connects the pieces: rules
// (core/), drawing (render2d/), controls (input/), screens (ui/) and sound (audio/).
import { TICK, DIFFICULTY, DEFAULT_DIFFICULTY } from './core/config.js';
import { createWorld } from './core/world.js';
import { stepWorld } from './core/step.js';
import { drainEvents } from './core/events.js';
import { randomSeed } from './shared/random.js';
import { byId } from './shared/dom.js';
import { load, save } from './shared/storage.js';
import { ANIMALS } from './fighters/animals.js';
import { THEMES, THEME_IDS } from './world/themes.js';
import { createAudio } from './audio/sound.js';
import { createCamera, resizeCamera, cameraTarget, updateCamera } from './render/camera.js';
import { createFx, handleEvents, updateFx } from './render/fx.js';
import { create2dRenderer } from './render2d/renderer.js';
import { canUse3d, load3d } from './render3d/load3d.js';
import { createControls } from './input/controls.js';
import { createHud } from './ui/hud.js';
import { buildRoster, buildChoice, buildPantry, buildBoxes, buildRoles, buildArmorGuide, buildEncyclopedia } from './ui/menu.js';
import { resultText, plural } from './ui/text.js';

const RESULT_DELAY = { win: 1.2, lose: 1.8 };
const DEMO_RESTART = 3; // seconds before the menu's background match starts over
const MAX_STEPS = 6; // never run more than this many rule steps per frame (slow devices)
const lowPower = matchMedia('(pointer: coarse)').matches;
const has3d = canUse3d();

// ---- saved settings (checked, since storage can hold anything) ----
const pickOne = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
const settings = {
  animal: pickOne(load('animal', 0), ANIMALS.map((_, i) => i), 0),
  difficulty: pickOne(load('difficulty', DEFAULT_DIFFICULTY), Object.keys(DIFFICULTY), DEFAULT_DIFFICULTY),
  theme: pickOne(load('theme', 'random'), ['random', ...THEME_IDS], 'random'),
  view: has3d ? pickOne(load('view', '3d'), ['3d', '2d'], '3d') : '2d',
};
let wins = Number.isInteger(load('wins', 0)) ? load('wins', 0) : 0;

// ---- the pieces ----
const app = { mode: 'menu', world: null, viewerId: -1, fx: createFx(lowPower), cam: createCamera(), acc: 0, last: performance.now(), time: 0, endTimer: 0, demoTimer: 0 };
const canvas = byId('view');
let renderer = create2dRenderer(canvas);
const audio = createAudio();
const controls = createControls({
  surface: canvas,
  isPlaying: () => app.mode === 'play',
  onPause: togglePause,
  onMute: () => updateMuteLabel(audio.toggleMute()),
  onTouchMode: (on) => document.body.classList.toggle('touch', on),
});
document.body.classList.toggle('touch', lowPower);
const hud = createHud(controls);
const screens = { menu: byId('menu'), over: byId('over'), pause: byId('pause') };

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.resize(w, h, Math.min(devicePixelRatio || 1, lowPower ? 1.5 : 2));
  resizeCamera(app.cam, w, h);
}
new ResizeObserver(resize).observe(canvas);

// ---- 2D or 3D view (3D downloads the first time it's picked) ----
function useRenderer(next) {
  renderer.destroy();
  renderer = next;
  resize();
}
function showViewChoice(note = '') {
  buildChoice(byId('viewChoice'), [{ id: '3d', label: '3D', disabled: !has3d, note: "This device can't show 3D" }, { id: '2d', label: '2D' }], settings.view, setView);
  byId('viewInfo').textContent = note || (has3d ? '' : "This device can't show 3D, so the game uses 2D.");
}
function fallBackTo2d(note) {
  settings.view = '2d';
  if (renderer.kind !== '2d') useRenderer(create2dRenderer(canvas));
  showViewChoice(note);
}
async function setView(id) {
  settings.view = id;
  save('view', id);
  byId('viewInfo').textContent = '';
  if (id === renderer.kind) return;
  if (id === '2d') return useRenderer(create2dRenderer(canvas));
  byId('viewInfo').textContent = 'Loading 3D…';
  try {
    const make3d = await load3d();
    if (settings.view !== '3d' || renderer.kind === '3d') return; // picked 2D again while loading
    useRenderer(make3d(canvas, { lowPower, onLost: () => fallBackTo2d('3D stopped working on this device, so the game switched to 2D.') }));
    byId('viewInfo').textContent = '';
  } catch {
    fallBackTo2d("3D couldn't start on this device, so the game is using 2D.");
  }
}

// ---- modes: menu, play, paused, over ----
function setMode(mode) {
  app.mode = mode;
  for (const [name, node] of Object.entries(screens)) node.hidden = name !== (mode === 'paused' ? 'pause' : mode);
  hud.show(mode !== 'menu' && app.viewerId >= 0);
  document.body.classList.toggle('playing', mode === 'play');
}

function startDemo() {
  app.world = createWorld({ seed: randomSeed() });
  app.viewerId = -1;
  app.fx = createFx(lowPower);
  app.demoTimer = 0;
}

function startMatch() {
  audio.unlock();
  for (const key of Object.keys(settings)) save(key, settings[key]);
  app.world = createWorld({ seed: randomSeed(), theme: settings.theme, difficulty: settings.difficulty, humans: [{ animal: settings.animal }] });
  app.viewerId = 0;
  app.fx = createFx(lowPower);
  app.endTimer = 0;
  controls.reset();
  setMode('play');
}

function toMenu() {
  startDemo();
  showRecord();
  setMode('menu');
}

function togglePause() {
  if (app.mode === 'play') setMode('paused');
  else if (app.mode === 'paused') setMode('play');
}

function finish() {
  const { title, body } = resultText(app.world, app.viewerId);
  if (app.world.fighters[app.viewerId].place === 1) save('wins', ++wins);
  byId('overTitle').textContent = title;
  byId('overText').textContent = body;
  setMode('over');
}

function checkEnd(dt) {
  const { world } = app;
  if (app.mode === 'menu') {
    if (world.over && (app.demoTimer += dt) > DEMO_RESTART) startDemo();
    return;
  }
  if (app.mode !== 'play') return;
  const me = world.fighters[app.viewerId];
  if (me.alive && !world.over) return;
  app.endTimer += dt;
  if (app.endTimer > (me.alive ? RESULT_DELAY.win : RESULT_DELAY.lose)) finish();
}

// ---- the frame loop: rules advance in fixed steps, drawing happens once per frame ----
function frame(now) {
  const dt = Math.min(0.1, (now - app.last) / 1000);
  app.last = now;
  const { world } = app;
  if (app.mode !== 'paused') {
    app.time += dt;
    app.acc += dt;
    let steps = 0;
    while (app.acc >= TICK && steps < MAX_STEPS) {
      const me = world.fighters[app.viewerId];
      const inputs = app.mode === 'play' && me?.alive ? { [app.viewerId]: controls.read(app.cam, me) } : {};
      stepWorld(world, inputs);
      app.acc -= TICK;
      steps++;
    }
    if (steps === MAX_STEPS) app.acc = 0;
    handleEvents(app.fx, world, drainEvents(world), { viewerId: app.viewerId, cam: app.cam, audio });
    updateFx(app.fx, dt);
    checkEnd(dt);
  }
  const target = cameraTarget(world, app.viewerId);
  updateCamera(app.cam, target, dt);
  renderer.render(world, app.fx, app.cam, app.viewerId, target, app.time);
  if (app.viewerId >= 0) hud.update(world, app.viewerId, app.fx);
  requestAnimationFrame(frame);
}

// ---- menu and buttons ----
function showRecord() {
  byId('record').textContent = wins ? `You've won ${plural(wins, 'match')}.` : 'Tip: double-tap an animal to jump straight in.';
}
function updateMuteLabel(muted) {
  byId('muteBtn').textContent = muted ? 'Sound: off' : 'Sound: on';
}

buildRoster(byId('roster'), byId('skillInfo'), settings.animal, { onPick: (i) => (settings.animal = i), onStart: startMatch });
const describeMap = (id) => {
  const t = THEMES[id];
  byId('mapInfo').textContent = t ? `${t.name}, ${t.place}: ${t.blurb}` : 'A different Philippine scenic spot every match.';
};
buildChoice(byId('mapChoice'), [{ id: 'random', label: 'Random' }, ...THEME_IDS.map((id) => ({ id, label: THEMES[id].name }))], settings.theme, (id) => {
  settings.theme = id;
  describeMap(id);
});
describeMap(settings.theme);
buildChoice(byId('levelChoice'), Object.entries(DIFFICULTY).map(([id, d]) => ({ id, label: d.label })), settings.difficulty, (id) => (settings.difficulty = id));
showViewChoice();
if (settings.view === '3d') setView('3d');
buildRoles(byId('roles'));
buildEncyclopedia(byId('encyclopedia'));
buildPantry(byId('pantry'));
buildArmorGuide(byId('armorGuide'));
buildBoxes(byId('boxes'));

byId('playBtn').addEventListener('click', startMatch);
byId('againBtn').addEventListener('click', startMatch);
byId('menuBtn').addEventListener('click', toMenu);
byId('resumeBtn').addEventListener('click', togglePause);
byId('quitBtn').addEventListener('click', toMenu);
byId('pauseBtn').addEventListener('click', togglePause);
byId('muteBtn').addEventListener('click', () => updateMuteLabel(audio.toggleMute()));
addEventListener('blur', () => {
  controls.reset();
  if (app.mode === 'play') setMode('paused');
});
document.addEventListener('visibilitychange', () => document.hidden && app.mode === 'play' && setMode('paused'));

updateMuteLabel(audio.muted);
toMenu();
requestAnimationFrame(frame);
