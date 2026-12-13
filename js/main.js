/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Starts the game and runs the frame loop. It connects the pieces: rules (core/), the 3D
// view (render3d/), the Food Toss minigame (minigame/), controls (input/), screens (ui/) and sound (audio/).
import { TICK, DIFFICULTY, DEFAULT_DIFFICULTY, MODES, DEFAULT_MODE, FEEL } from './core/config.js';
import { createWorld } from './core/world.js';
import { stepWorld } from './core/step.js';
import { drainEvents } from './core/events.js';
import { randomSeed } from './shared/random.js';
import { byId, el } from './shared/dom.js';
import { load, save } from './shared/storage.js';
import { ANIMALS } from './fighters/animals.js';
import { THEMES, THEME_IDS } from './world/themes.js';
import { createAudio } from './audio/sound.js';
import { createCamera, resizeCamera, cameraTarget, updateCamera } from './render/camera.js';
import { createFx, handleEvents, updateFx } from './render/fx.js';
import { canUse3d, load3d } from './render3d/load3d.js';
import { createToss, stepToss, throwAt } from './minigame/toss.js';
import { drawToss, toStage } from './minigame/toss2d.js';
import { createControls } from './input/controls.js';
import { aimAlong, aimNear, ASSIST } from './input/assist.js';
import { createHud } from './ui/hud.js';
import { buildRoster, buildChoice, buildSelect, wireTabs, buildPantry, buildBoxes, buildRoles, buildArmorGuide, buildEncyclopedia, RANDOM, ROLE_TABS, animalsIn } from './ui/menu.js';
import { resultText, plural } from './ui/text.js';
import { createSettings, showKeyLabels, applyTouchLayout } from './ui/settings.js';
import { createCoach } from './ui/coach.js';
import { createStats, trackStats, summaryStats, timeline, matchTip } from './ui/summary.js';
import { createLobby } from './ui/lobby.js';
import { ROLES } from './fighters/roles.js';
import { SKILLS } from './fighters/skills.js';
import { angleDiff } from './shared/math.js';

const RESULT_DELAY = { win: 1.2, lose: 1.8 };
const DEMO_RESTART = 3; // seconds before the menu's background match starts over
const MAX_STEPS = 6; // never run more than this many rule steps per frame (slow devices)
const PREVIEW_CYCLE = { animal: 0.9, map: 3 }; // seconds per picture while "Random" is picked
const VIEW_CHOICES = [
  { id: 'top', label: 'Top-down', info: 'See the whole fight from above. The mouse aims.' },
  { id: 'third', label: 'Third person', info: 'Behind your animal. You steer by where you look, and throws lock onto rivals ahead.' },
  { id: 'first', label: 'First person', info: "Through your animal's eyes. You steer by where you look, and throws lock onto rivals ahead." },
];
const MODE_INFO = {
  solo: 'Everyone for themselves: 8 animals, last one standing wins.',
  trio: 'Your team of 3 against a team of 3.',
  quad: 'Your team of 4 against a team of 4.',
  five: 'Your team of 5 against a team of 5, on a slightly bigger map.',
  squads: 'Your squad of 5 against 11 other squads: 60 animals on a much bigger map.',
};
const lowPower = matchMedia('(pointer: coarse)').matches;
const has3d = canUse3d();

// ---- saved settings (checked, since storage can hold anything) ----
const pickOne = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
const settings = {
  animal: pickOne(load('animal', 0), [...ANIMALS.map((_, i) => i), RANDOM], 0),
  roleFilter: pickOne(load('roleFilter', 'all'), ROLE_TABS, 'all'),
  difficulty: pickOne(load('difficulty', DEFAULT_DIFFICULTY), Object.keys(DIFFICULTY), DEFAULT_DIFFICULTY),
  theme: pickOne(load('theme', 'random'), ['random', ...THEME_IDS], 'random'),
  mode: pickOne(load('mode', DEFAULT_MODE), Object.keys(MODES), DEFAULT_MODE),
  view: pickOne(load('view', 'top'), VIEW_CHOICES.map((v) => v.id), 'top'),
};
const savedNumber = (key) => (Number.isInteger(load(key, 0)) ? load(key, 0) : 0);
let wins = savedNumber('wins'), tossBest = savedNumber('tossBest');

// ---- the pieces ----
const app = {
  mode: 'menu', activity: 'battle', resumeTo: 'play', world: null, toss: null, viewerId: -1, fx: createFx(lowPower), cam: createCamera(),
  acc: 0, last: performance.now(), time: 0, endTimer: 0, demoTimer: 0, ratio: 1, stats: null, next: null,
};
const canvas = byId('view');
let renderer = null, preview = null; // the 3D battle view and menu previews, once downloaded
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
const settingsUi = createSettings({ onTest: () => audio.play('pickup') });
const coach = createCoach(controls);
applyTouchLayout();
showKeyLabels();
const screens = { hero: byId('hero'), menu: byId('menu'), lobby: byId('lobby'), over: byId('over'), pause: byId('pause') };
const lobby = createLobby();
/** Screens where the background match plays behind (seen from above, nobody to follow). */
const DEMO_MODES = ['hero', 'menu', 'lobby'];
const inDemo = () => DEMO_MODES.includes(app.mode);

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  app.ratio = Math.min(devicePixelRatio || 1, lowPower ? 1.5 : 2);
  if (renderer) renderer.resize(w, h, app.ratio);
  else [canvas.width, canvas.height] = [Math.round(w * app.ratio), Math.round(h * app.ratio)];
  resizeCamera(app.cam, w, h);
}
new ResizeObserver(resize).observe(canvas);

// ---- the 3D view downloads right after the menu shows ----
function without3d(note) {
  renderer?.destroy();
  renderer = preview = null;
  resize();
  byId('playBtn').disabled = true;
  byId('playBtn').textContent = 'Play';
  byId('loadInfo').textContent = note;
  document.body.classList.add('no-3d');
}
async function start3d() {
  if (!has3d) return without3d("This device can't run the 3D battle, but you can still play Food Toss!");
  byId('playBtn').disabled = true;
  byId('playBtn').textContent = 'Loading 3D…';
  try {
    const parts = await load3d();
    renderer = parts.makeRenderer(canvas, {
      lowPower,
      onLost: () => {
        if (app.activity === 'battle' && !inDemo()) toMenu();
        without3d('3D stopped working on this device. Reload the page to try again, or play Food Toss.');
      },
    });
    preview = parts.makePreview();
    resize();
    byId('playBtn').disabled = false;
    byId('playBtn').textContent = 'Play';
  } catch {
    without3d("3D couldn't start on this device, but you can still play Food Toss!");
  }
}

// ---- modes: menu, play, toss (the minigame), paused, over ----
function setMode(mode) {
  app.mode = mode;
  if (mode !== 'play') controls.releaseMouse();
  for (const [name, node] of Object.entries(screens)) node.hidden = name !== (mode === 'paused' ? 'pause' : mode);
  hud.show(app.activity === 'battle' && !DEMO_MODES.includes(mode) && app.viewerId >= 0);
  document.body.classList.toggle('playing', mode === 'play' || mode === 'toss');
}

/** The camera view: the menu's background match is always seen from above. */
function useView(view, yaw = 0) {
  app.cam.view = view;
  app.cam.yaw = yaw;
  app.cam.pitch = 0;
  app.cam.assist = -1;
  controls.setView(view, yaw);
  document.body.classList.toggle('pov', view !== 'top');
}

function startDemo() {
  app.world = createWorld({ seed: randomSeed(), drop: true });
  useView('top');
  app.viewerId = -1;
  app.fx = createFx(lowPower);
  app.demoTimer = 0;
  app.stats = null;
  coach.stop();
}

/** The animal to play: the one picked, or a surprise from the chosen role tab. */
function pickAnimal() {
  if (settings.animal !== RANDOM) return settings.animal;
  const pool = animalsIn(settings.roleFilter);
  return pool[randomSeed() % pool.length];
}

function saveSettings() {
  for (const key of Object.keys(settings)) save(key, settings[key]);
}

/** Play: the match is made now, and the lobby shows your squad while the background match plays on. */
function openLobby() {
  if (!renderer) return;
  audio.unlock();
  saveSettings();
  const animal = pickAnimal();
  if (app.activity !== 'battle' || !inDemo()) startDemo(); // coming from a finished match or Food Toss
  app.activity = 'battle';
  const world = createWorld({ seed: randomSeed(), theme: settings.theme, difficulty: settings.difficulty, mode: settings.mode, humans: [{ animal }], drop: true });
  app.next = { world, animal, time: 0, length: lobby.open(world, 0) };
  setMode('lobby');
}

/** Off the lobby and into the balloon. */
function startMatch() {
  if (!app.next) return;
  const { world, animal } = app.next;
  app.next = null;
  app.world = world;
  app.viewerId = 0;
  useView(settings.view, app.world.fighters[0].angle);
  app.fx = createFx(lowPower);
  app.endTimer = 0;
  app.stats = createStats();
  coach.start(app.world);
  if (settings.animal === RANDOM) {
    const me = app.world.fighters[0];
    app.fx.floats.push({ x: me.x, y: me.y - 50, text: `You're the ${ANIMALS[animal].name}!`, color: '#ffd23a', life: 2.5 });
  }
  controls.reset();
  setMode('play');
}

function startToss() {
  audio.unlock();
  saveSettings();
  app.activity = 'toss';
  app.toss = createToss(randomSeed(), pickAnimal());
  controls.reset();
  setMode('toss');
}

function toMenu() {
  app.activity = 'battle';
  app.next = null;
  startDemo();
  showRecord();
  showHero();
  setMode('hero');
}

/** The full menu (animal, mode, map...), on one of its tabs. */
function openMenu(tab = 'viewPlay') {
  setMode('menu');
  document.querySelector(`.menu-tabs .tab[data-view="${tab}"]`)?.click();
}

/** The hero screen's chips (what you'll play, click to change) and its note. */
function showHero() {
  const chips = [
    ['Animal', settings.animal === RANDOM ? (settings.roleFilter === 'all' ? 'Random' : `Random ${ROLES[settings.roleFilter].name}`) : ANIMALS[settings.animal].name],
    ['Mode', MODES[settings.mode].label],
    ['Map', settings.theme === 'random' ? 'Random' : THEMES[settings.theme].name],
    ['CPUs', DIFFICULTY[settings.difficulty].label],
    ['Camera', VIEW_CHOICES.find((v) => v.id === settings.view).label],
  ];
  byId('heroChips').replaceChildren(...chips.map(([k, v]) => el('button', { type: 'button', class: 'chip', onclick: () => openMenu() }, [el('small', { text: k }), el('b', { text: v })])));
  byId('heroNote').textContent = byId('record').textContent;
}

/** The hero screen's animal: the one picked (or flipping through the role, for Random), turning in 3D. */
function drawHero() {
  const pool = animalsIn(settings.roleFilter);
  const a = ANIMALS[settings.animal === RANDOM ? pool[Math.floor(app.time / PREVIEW_CYCLE.animal) % pool.length] : settings.animal];
  if (byId('heroName').textContent !== a.name) {
    byId('heroName').textContent = a.name;
    byId('heroRole').replaceChildren(el('span', { class: `role role-${a.role}`, text: ROLES[a.role].name }));
    byId('heroSkill').textContent = `Skill: ${SKILLS[a.skill].name}`;
  }
  preview?.drawAnimal(byId('heroPreview'), a, app.time);
}

/** The lobby: everyone getting ready, each animal turning in 3D, then the drop. */
function updateLobby(dt) {
  const n = app.next;
  if (!n) return;
  n.time += dt;
  if (lobby.update(n.time)) return startMatch();
  if (preview) for (const p of lobby.pictures) preview.drawAnimal(p.canvas, p.animal, app.time + p.animal.speed);
}

function togglePause() {
  if (app.mode === 'play' || app.mode === 'toss') {
    app.resumeTo = app.mode;
    setMode('paused');
  } else if (app.mode === 'paused') setMode(app.resumeTo);
}

/** The end screen. summary (battles only): { stats: [[label, value]], moments: [[time, text]], tip }. */
function showResult(title, body, summary = null) {
  byId('overTitle').textContent = title;
  byId('overText').textContent = body;
  byId('overStats').replaceChildren(...(summary?.stats || []).map(([k, v]) => el('div', {}, [el('dt', { text: k }), el('dd', { text: v })])));
  byId('overTimeline').replaceChildren(...(summary?.moments || []).map(([t, text]) => el('li', {}, [el('b', { text: t }), text])));
  byId('overTip').textContent = summary?.tip || '';
  screens.over.firstElementChild.classList.toggle('over-wide', Boolean(summary));
  setMode('over');
}

function finish() {
  const { title, body } = resultText(app.world, app.viewerId), me = app.world.fighters[app.viewerId];
  if (me.place === 1) save('wins', ++wins);
  coach.stop();
  const s = app.stats;
  showResult(title, body, s && { stats: summaryStats(s, app.world, me), moments: timeline(s), tip: matchTip(s, me) });
}

function finishToss() {
  const s = app.toss, record = s.score > tossBest;
  if (record) save('tossBest', (tossBest = s.score));
  showResult(`Food Toss: ${plural(s.score, 'point')}`, `${plural(s.hits, 'hit')} from ${plural(s.throws, 'tomato', 'tomatoes')}, best combo ${s.best}. ${record ? 'A new high score!' : `High score: ${tossBest}.`}`);
}

function checkEnd(dt) {
  const { world } = app;
  if (inDemo()) {
    if (world.over && (app.demoTimer += dt) > DEMO_RESTART) startDemo();
    return;
  }
  if (app.mode !== 'play') return;
  const me = world.fighters[app.viewerId];
  // in team modes you keep watching your teammates until your whole team is out
  if (!world.over && (me.alive || !me.place)) return;
  app.endTimer += dt;
  if (app.endTimer > (me.place === 1 ? RESULT_DELAY.win : RESULT_DELAY.lose)) finish();
}

// ---- Food Toss: tap or click to throw ----
canvas.addEventListener('pointerdown', (e) => {
  if (app.mode !== 'toss') return;
  const b = canvas.getBoundingClientRect(), p = toStage(b.width, b.height, e.clientX - b.left, e.clientY - b.top);
  if (throwAt(app.toss, p.x, p.y)) audio.play('throw');
});

function updateToss(dt) {
  const s = app.toss, before = { hits: s.hits, score: s.score, splats: s.splats.length };
  stepToss(s, dt);
  if (s.hits > before.hits) audio.play('hit');
  else if (s.score < before.score) audio.play('bad');
  else if (s.splats.length > before.splats) audio.play('break');
  if (s.over && app.mode === 'toss') finishToss();
}

function drawTossFrame() {
  const c = canvas.getContext('2d');
  c.setTransform(app.ratio, 0, 0, app.ratio, 0, 0);
  drawToss(c, app.toss, canvas.width / app.ratio, canvas.height / app.ratio, app.time, app.toss.animal);
}

// ---- the battle: rules advance in fixed steps, drawing happens once per frame ----
function updateBattle(dt) {
  const { world } = app;
  app.acc += app.fx.pause > 0 ? dt * FEEL.pauseSpeed : dt; // a big hit lands: time slows for a blink
  let steps = 0;
  while (app.acc >= TICK && steps < MAX_STEPS) {
    const me = world.fighters[app.viewerId];
    let inputs = {};
    if (app.mode === 'play' && me?.alive) {
      const it = controls.read(app.cam, me, TICK);
      // third and first person: aim where you look, helped onto a rival near the middle
      if (app.cam.view !== 'top') {
        const helped = aimAlong(world, me, controls.look.yaw, app.cam.view, it);
        app.cam.assist = helped?.id ?? -1;
        if (it.ping && helped && !me.air && !controls.pingedMap) [it.pingX, it.pingY] = [helped.x, helped.y]; // ping the rival you're aiming at
        // while you throw or move, the view drifts onto the picked rival (more on touch screens)
        if (helped && (it.fire || it.mx || it.my)) {
          const want = Math.atan2(helped.y - me.y, helped.x - me.x), pull = controls.touchMode ? ASSIST.pull.touch : ASSIST.pull.mouse;
          controls.look.yaw += angleDiff(want, controls.look.yaw) * Math.min(1, pull * TICK);
        }
      } else if (it.fire) {
        // top view: a throw close to a rival goes onto them (and ahead of them)
        app.cam.assist = aimNear(world, me, controls.touchMode ? 'touch' : 'top', it)?.id ?? -1;
      } else app.cam.assist = -1;
      inputs = { [app.viewerId]: it };
    }
    stepWorld(world, inputs);
    app.acc -= TICK;
    steps++;
  }
  if (steps === MAX_STEPS) app.acc = 0;
  const events = drainEvents(world);
  handleEvents(app.fx, world, events, { viewerId: app.viewerId, cam: app.cam, audio });
  if (app.mode === 'play' && app.stats) {
    trackStats(app.stats, world, events, app.viewerId);
    coach.update(world, world.fighters[app.viewerId], events, app.cam.view !== 'top');
  }
  updateFx(app.fx, dt);
  checkEnd(dt);
}

function drawBattle(dt) {
  const target = cameraTarget(app.world, app.viewerId), me = app.world.fighters[app.viewerId], pov = app.cam.view !== 'top';
  updateCamera(app.cam, target, dt);
  if (pov && target === me && me.alive) [app.cam.yaw, app.cam.pitch] = [controls.look.yaw, controls.look.pitch];
  else if (pov) app.cam.yaw += angleDiff(target.angle, app.cam.yaw) * Math.min(1, dt * 3); // watching someone else: turn with them
  document.body.classList.toggle('mouse-captured', controls.mouseCaptured || app.mode !== 'play');
  renderer?.render(app.world, app.fx, app.cam, app.viewerId, target, app.time);
  if (app.viewerId >= 0) hud.update(app.world, app.viewerId, app.fx, pov && me?.alive ? controls.look.yaw : null);
}

/** The menu's turning 3D previews; "Random" flips through the choices. */
function drawPreviews() {
  if (!preview) return;
  const pool = animalsIn(settings.roleFilter);
  const animal = settings.animal === RANDOM ? pool[Math.floor(app.time / PREVIEW_CYCLE.animal) % pool.length] : settings.animal;
  const theme = settings.theme === 'random' ? THEME_IDS[Math.floor(app.time / PREVIEW_CYCLE.map) % THEME_IDS.length] : settings.theme;
  preview.drawAnimal(byId('animalPreview'), ANIMALS[animal], app.time);
  preview.drawMap(byId('mapPreview'), theme, app.time);
}

function frame(now) {
  const dt = Math.min(0.1, Math.max(0, (now - app.last) / 1000)); // the first frame can be stamped before the page clock started
  app.last = now;
  if (app.mode !== 'paused') {
    app.time += dt;
    if (app.activity === 'toss') updateToss(dt);
    else updateBattle(dt);
  }
  if (app.activity === 'toss') drawTossFrame();
  else drawBattle(dt);
  if (app.mode === 'menu') drawPreviews();
  if (app.mode === 'hero') drawHero();
  if (app.mode === 'lobby') updateLobby(dt);
  requestAnimationFrame(frame);
}

// ---- menu and buttons ----
function showRecord() {
  const parts = [wins ? `You've won ${plural(wins, 'match')}.` : 'Tip: double-tap an animal to jump straight in.'];
  if (tossBest) parts.push(`Food Toss high score: ${tossBest}.`);
  byId('record').textContent = parts.join(' ');
}
function updateMuteLabel(muted) {
  byId('muteBtn').textContent = muted ? 'Sound: off' : 'Sound: on';
}

buildRoster(byId('roleTabs'), byId('roster'), byId('skillInfo'), { selected: settings.animal, filter: settings.roleFilter }, {
  onPick: (pick) => (settings.animal = pick),
  onFilter: (id) => (settings.roleFilter = id),
  onStart: openLobby,
});
const describeMap = (id) => {
  const t = THEMES[id];
  byId('mapInfo').textContent = t ? `${t.name}, ${t.place}: ${t.blurb}` : 'A different Philippine scenic spot every match.';
};
buildSelect(byId('mapChoice'), [{ id: 'random', label: 'Random map' }, ...THEME_IDS.map((id) => ({ id, label: THEMES[id].name }))], settings.theme, (id) => {
  settings.theme = id;
  describeMap(id);
});
describeMap(settings.theme);
const describe = (id, text) => (byId(id).textContent = text);
buildChoice(byId('modeChoice'), Object.entries(MODES).map(([id, m]) => ({ id, label: m.label })), settings.mode, (id) => {
  settings.mode = id;
  describe('modeInfo', MODE_INFO[id]);
});
describe('modeInfo', MODE_INFO[settings.mode]);
buildChoice(byId('viewChoice'), VIEW_CHOICES, settings.view, (id) => {
  settings.view = id;
  describe('viewInfo', VIEW_CHOICES.find((v) => v.id === id).info);
});
describe('viewInfo', VIEW_CHOICES.find((v) => v.id === settings.view).info);
buildChoice(byId('levelChoice'), Object.entries(DIFFICULTY).map(([id, d]) => ({ id, label: d.label })), settings.difficulty, (id) => (settings.difficulty = id));
buildRoles(byId('roles'));
buildEncyclopedia(byId('encyclopedia'));
buildPantry(byId('pantry'));
buildArmorGuide(byId('armorGuide'));
buildBoxes(byId('boxes'));
// the menu's tabs (Play, How to play, Guides) and the guide picker, so the menu stays one screen long
wireTabs([...document.querySelectorAll('.menu-tabs .tab[data-view]')]);
byId('settingsBtn').addEventListener('click', () => settingsUi.open(() => byId('settingsBtn').focus()));
byId('pauseSettingsBtn').addEventListener('click', () => settingsUi.open(() => byId('resumeBtn').focus()));
const GUIDES = [['encyclopedia', 'Animals'], ['roles', 'Roles'], ['pantry', 'Food'], ['armorGuide', 'Armor & chef'], ['boxes', 'Lunchboxes']];
buildChoice(byId('guideTabs'), GUIDES.map(([id, label]) => ({ id, label })), 'encyclopedia', (id) => GUIDES.forEach(([g]) => (byId(g).hidden = g !== id)));

byId('playBtn').addEventListener('click', openLobby);
byId('heroPlay').addEventListener('click', openLobby);
byId('heroCustomize').addEventListener('click', () => openMenu('viewPlay'));
byId('heroHow').addEventListener('click', () => openMenu('viewHow'));
byId('heroGuides').addEventListener('click', () => openMenu('viewGuides'));
byId('heroToss').addEventListener('click', startToss);
byId('heroSettings').addEventListener('click', () => settingsUi.open(() => byId('heroSettings').focus()));
byId('menuBack').addEventListener('click', () => { saveSettings(); showHero(); setMode('hero'); });
byId('lobbyGo').addEventListener('click', startMatch);
byId('lobbyBack').addEventListener('click', () => { app.next = null; showHero(); setMode('hero'); });
byId('tossBtn').addEventListener('click', startToss);
byId('againBtn').addEventListener('click', () => (app.activity === 'toss' ? startToss() : openLobby()));
byId('menuBtn').addEventListener('click', toMenu);
byId('resumeBtn').addEventListener('click', togglePause);
byId('quitBtn').addEventListener('click', toMenu);
byId('pauseBtn').addEventListener('click', togglePause);
byId('muteBtn').addEventListener('click', () => updateMuteLabel(audio.toggleMute()));
addEventListener('blur', () => {
  controls.reset();
  if (app.mode === 'play' || app.mode === 'toss') togglePause();
});
document.addEventListener('visibilitychange', () => document.hidden && (app.mode === 'play' || app.mode === 'toss') && togglePause());

updateMuteLabel(audio.muted);
toMenu();
start3d();
requestAnimationFrame(frame);
