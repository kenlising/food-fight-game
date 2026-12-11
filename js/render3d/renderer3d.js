/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The 3D renderer: the same match as the 2D view, seen through a tilted camera. It offers the
// same three functions (resize, render, destroy), so the game can switch views freely.
// The rules never change: this only redraws world state each frame.
// The 2D canvas stays on top of the 3D picture for names, health bars and damage numbers.
import { MAP_SIZE } from '../core/config.js';
import { THEMES } from '../world/themes.js';
import { FOODS } from '../items/foods.js';
import { QUALITY, freshness } from '../items/quality.js';
import { activeWeapon } from '../items/inventory.js';
import { hasStatus } from '../fighters/status.js';
import { canSee } from '../render/sight.js';
import { distXY, TAU, angleDiff } from '../shared/math.js';
import { outlinedText } from '../shared/canvas.js';
import { drawFood, drawFoodIcon, drawArmorIcon, drawLunchbox, LEVEL_TRIM } from '../render2d/sprites.js';
import { createKit } from './kit3d.js';
import { animalSpec } from './animals3d.js';
import { createRig, isBlinking, facingFor } from './rig3d.js';
import { chefSpec, STEAM_FROM } from './chef3d.js';
import { STAGES, propParts, wallParts, coverParts, edgeParts, sceneryParts } from './stage3d.js';

export const CAMERA = { fov: 40, pitch: (50 * Math.PI) / 180, fill: 0.78, aimHeight: 20 };
const SPIN = { roll: 10, tomato: 10, croissant: 18, kernel: 6, popcorn: 4, pbj: 6, pizza: 14, honey: 3 };
const HAZARD_LOOK = { mud: ['#6e4828', 0.75], honey: ['#f2a91a', 0.6], musk: ['#fff0b4', 0.35] };
const LIMITS = { decals: 1600, particles: 700, hazards: 90, shadows: 260 };

export function create3dRenderer(THREE, canvas, { lowPower = false, onLost = () => {} } = {}) {
  const glCanvas = document.createElement('canvas');
  glCanvas.className = 'view3d';
  glCanvas.setAttribute('aria-hidden', 'true');
  canvas.before(glCanvas);
  const gl = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: !lowPower, powerPreference: 'high-performance' });
  glCanvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    onLost();
  });
  const overlay = canvas.getContext('2d');
  const kit = createKit(THREE);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 10, 12000);
  const hemi = new THREE.HemisphereLight('#ffffff', '#808080', 1.6);
  const sun = new THREE.DirectionalLight('#ffffff', 1.9);
  sun.position.set(-0.45, 1, 0.55);
  scene.add(hemi, sun);
  const tmp = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4(), tmpC = new THREE.Color(), one = new THREE.Vector3(1, 1, 1);
  const flat = (g) => g.rotateX(-Math.PI / 2);
  let dpr = 1, width = 800, height = 600, lastCam = null;

  // ---- pictures for flat things (food, armor, lunchboxes, the chef), painted with the 2D art ----
  const pictures = new Map();
  function picture(key, size, paint) {
    if (!pictures.has(key)) {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      paint(c.getContext('2d'), size);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      pictures.set(key, t);
    }
    return pictures.get(key);
  }
  const FOOD_PX = 0.26; // a food's drawing size as a share of its picture
  const foodPic = (type) => picture(`food:${type}`, 96, (g, s) => drawFood(g, type, s / 2, s / 2, s * FOOD_PX));
  const ICON_PX = 0.3;
  const lootPic = (item) => item.kind === 'box' ? picture('box', 96, (g, s) => drawLunchbox(g, s / 2, s / 2, s * ICON_PX))
    : item.kind === 'armor' ? picture(`armor:${item.piece.slot}:${item.piece.level}`, 96, (g, s) => drawArmorIcon(g, item.piece.slot, s / 2, s / 2, s * ICON_PX, item.piece.level))
      : picture(`icon:${item.weapon.type}`, 96, (g, s) => drawFoodIcon(g, item.weapon.type, s / 2, s / 2, s * ICON_PX));
  const dotPic = () => picture('dot', 64, (g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.6, 'rgba(255,255,255,.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  });

  // ---- pools: things that come and go each frame reuse the same objects ----
  function spritePool() {
    const list = [];
    let used = 0;
    return {
      begin() { used = 0; },
      end() { for (let i = used; i < list.length; i++) list[i].visible = false; },
      add(map, x, y, z, size, { rot = 0, opacity = 1, color = '#ffffff', order = 0 } = {}) {
        if (used === list.length) {
          const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
          scene.add(s);
          list.push(s);
        }
        const s = list[used++], m = s.material;
        s.visible = true;
        if (m.map !== map) m.map = map;
        m.rotation = rot;
        m.opacity = opacity;
        m.color.set(color);
        s.renderOrder = order;
        s.position.set(x, y, z);
        s.scale.set(size, size, 1);
        return s;
      },
    };
  }
  const sprites = spritePool();

  function instanced(geometry, material, max) {
    const mesh = new THREE.InstancedMesh(geometry, material, max);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.setColorAt(0, tmpC.set('#ffffff'));
    scene.add(mesh);
    return mesh;
  }
  const disc = flat(new THREE.CircleGeometry(1, 20));
  const shadows = instanced(disc, kit.basic('#000000', { opacity: 0.22 }), LIMITS.shadows);
  shadows.renderOrder = 1;
  const decals = instanced(disc, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), LIMITS.decals);
  const particles = instanced(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: dotPic(), transparent: true, depthWrite: false }), LIMITS.particles);
  particles.renderOrder = 5;
  const hazards = Object.fromEntries(Object.entries(HAZARD_LOOK).map(([kind, [color, opacity]]) => [kind, instanced(disc, kit.basic(color, { opacity }), LIMITS.hazards)]));
  const putFlat = (mesh, x, y, z, rx, rz, color) => {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    tmpM.compose(tmp.set(x, y, z), tmpQ.identity(), new THREE.Vector3(rx, 1, rz));
    mesh.setMatrixAt(mesh.count, tmpM);
    if (color) mesh.setColorAt(mesh.count, tmpC.set(color));
    mesh.count++;
  };
  const finish = (mesh) => {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  const lines = [], rings = [];
  const lineGeo = new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0, 0);
  const ringGeo = flat(new THREE.RingGeometry(0.9, 1, 40));
  function poolMesh(list, i, geometry) {
    if (!list[i]) {
      list[i] = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      scene.add(list[i]);
    }
    list[i].visible = true;
    return list[i];
  }

  // ---- the stage: built once per match ----
  let stage = null;
  const groundPicture = (id, t) => picture(`ground:${id}`, 256, (g, s) => {
    g.fillStyle = t.ground;
    g.fillRect(0, 0, s, s);
    const k = s / 160;
    if (t.terraces) {
      g.strokeStyle = t.groundSpecks[2];
      g.lineWidth = 4 * k;
      for (const y0 of [40, 120]) {
        g.beginPath();
        for (let x = 0; x <= s; x += 8) g.lineTo(x, (y0 + Math.sin((x / s) * TAU) * 10) * k);
        g.stroke();
      }
    }
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    g.lineWidth = 2 * k;
    for (let i = 0; i < 240; i++) {
      g.strokeStyle = t.groundSpecks[i % 3];
      const x = rand() * s, y = rand() * s;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rand() - 0.5) * 4 * k, y - (4 + rand() * 4) * k);
      g.stroke();
    }
  });
  const decorPicture = (id, t) => picture(`decor:${id}`, 36, (g) => {
    g.fillStyle = t.decor.base;
    g.fillRect(0, 0, 36, 36);
    g.fillStyle = t.decor.color;
    g.fillRect(0, 0, 18, 36);
    g.fillRect(0, 0, 36, 18);
  });
  const repeating = (tex, n) => {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(n, n);
    tex.anisotropy = gl.capabilities.getMaxAnisotropy();
    return tex;
  };

  function buildStage(world) {
    if (stage) {
      scene.remove(stage.group);
      stage.group.traverse((o) => o.geometry?.dispose());
    }
    for (const f of fighters.values()) scene.remove(f.model.root, f.extras);
    fighters.clear();
    const theme = THEMES[world.theme], look = STAGES[world.theme] || STAGES.chocolate, group = new THREE.Group();
    scene.background = new THREE.Color(look.sky);
    scene.fog = new THREE.Fog(look.fog, 1500, 4000);
    hemi.color.set(look.hemi[0]);
    hemi.groundColor.set(look.hemi[1]);
    sun.color.set(look.sun);

    const ground = new THREE.Mesh(flat(new THREE.PlaneGeometry(MAP_SIZE, MAP_SIZE)), new THREE.MeshLambertMaterial({ map: repeating(groundPicture(world.theme, theme).clone(), MAP_SIZE / 160) }));
    ground.position.set(MAP_SIZE / 2, 0, MAP_SIZE / 2);
    const outside = new THREE.Mesh(flat(new THREE.PlaneGeometry(MAP_SIZE * 7, MAP_SIZE * 7)), new THREE.MeshLambertMaterial({ color: theme.outside }));
    outside.position.set(MAP_SIZE / 2, -1, MAP_SIZE / 2);
    group.add(ground, outside);

    const decorMat = new THREE.MeshLambertMaterial({ map: repeating(decorPicture(world.theme, theme).clone(), 1) });
    const solid = [...edgeParts(theme.edge), ...sceneryParts(world.theme, theme)];
    for (const d of world.decor) {
      solid.push({ shape: 'box', at: [d.x, 0.6, d.y], size: [d.w, 1, d.h], dir: [0, 1, 0], normal: [-Math.sin(d.angle), 0, Math.cos(d.angle)], material: decorMat, line: false, uvScale: [d.w / 36, d.h / 36] });
    }
    const canopies = [], covers = [], fakeWalls = [];
    for (const o of world.obstacles) {
      const parts = propParts(o, theme.props[o.prop]);
      solid.push(...parts.solid);
      if (parts.canopy.length) {
        const g = kit.buildStatic(parts.canopy);
        group.add(g);
        canopies.push({ g, o });
      }
    }
    for (const w of world.walls) {
      if (!w.fake) {
        solid.push(...wallParts(w, theme.wall));
        continue;
      }
      const g = kit.buildStatic(wallParts(w, theme.wall));
      group.add(g);
      fakeWalls.push({ g, w });
    }
    for (const b of world.cover) {
      const g = kit.buildStatic(coverParts(b, theme.cover));
      group.add(g);
      covers.push({ g, b });
    }
    group.add(kit.buildStatic(solid));

    const burrows = world.burrows.map((b) => {
      const g = new THREE.Group(), rim = new THREE.Mesh(disc, kit.basic('#7a5532')), hole = new THREE.Mesh(disc, kit.basic('#2a1a10'));
      rim.scale.set(30, 1, 20);
      hole.scale.set(20, 1, 12);
      rim.position.y = 0.8;
      hole.position.set(0, 1, 2);
      g.position.set(b.x, 0, b.y);
      g.add(rim, hole);
      group.add(g);
      return { g, b, rim, hole };
    });

    // the marching-ant ring: a dark tint outside it and two bands of ants that march around
    const segs = 128, outPos = new Float32Array((segs + 1) * 2 * 3), outIdx = [];
    for (let i = 0; i < segs; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      outIdx.push(a, c, b, b, c, d);
    }
    const outGeo = new THREE.BufferGeometry();
    outGeo.setAttribute('position', new THREE.BufferAttribute(outPos, 3));
    outGeo.setIndex(outIdx);
    const storm = new THREE.Mesh(outGeo, kit.basic('#46180a', { opacity: 0.4, side: THREE.DoubleSide }));
    storm.frustumCulled = false;
    storm.renderOrder = 2;
    const antPic = picture('ants', 64, (g, s) => {
      g.clearRect(0, 0, s, s);
      g.fillStyle = '#2a1208';
      for (let i = 0; i < 2; i++) g.fillRect(i * s / 2 + 4, s * 0.2, s * 0.18, s * 0.6);
    });
    const bands = [[0, 7, -40], [11, 5, 30]].map(([extra, h, speed]) => {
      const tex = antPic.clone();
      tex.wrapS = THREE.RepeatWrapping;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 128, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, alphaTest: 0.3 }));
      m.scale.y = h * 1.6;
      group.add(m);
      return { m, tex, extra, speed };
    });
    group.add(storm);
    const next = new THREE.Mesh(new THREE.BufferGeometry(), kit.basic('#ffffff', { opacity: 0.8 }));
    group.add(next);

    scene.add(group);
    stage = { world, group, canopies, covers, fakeWalls, burrows, storm, segs, bands, next, nextKey: '' };
  }

  function updateStage(world, observer, time) {
    const near = (x, y, r) => observer && distXY(observer.x, observer.y, x, y) < r;
    for (const { g, o } of stage.canopies) kit.setLook(g, near(o.x, o.y, o.r + 10) ? 'fade' : 'normal');
    for (const { g, b } of stage.covers) kit.setLook(g, near(b.x, b.y, b.r) ? 'fade' : 'normal');
    for (const { g, w } of stage.fakeWalls) {
      const shimmer = !w.found && near(w.x + w.w / 2, w.y + w.h / 2, 140);
      kit.setLook(g, w.found ? 'ghost' : shimmer ? 'shimmer' : 'normal');
    }
    for (const { b, rim, hole } of stage.burrows) {
      const opacity = b.found ? 1 : near(b.x, b.y, 160) ? 0.35 : 0.1;
      rim.material = kit.basic('#7a5532', { opacity });
      hole.material = kit.basic('#2a1a10', { opacity });
    }
    const { ring } = world, r = Math.max(1, ring.r), pos = stage.storm.geometry.attributes.position;
    for (let i = 0; i <= stage.segs; i++) {
      const a = (i / stage.segs) * TAU, c = Math.cos(a), s = Math.sin(a);
      pos.setXYZ(i * 2, ring.x + c * r, 1.5, ring.y + s * r);
      pos.setXYZ(i * 2 + 1, ring.x + c * 9000, 1.5, ring.y + s * 9000);
    }
    pos.needsUpdate = true;
    stage.storm.geometry.computeBoundingSphere();
    for (const band of stage.bands) {
      const br = r + band.extra;
      band.m.position.set(ring.x, 0, ring.y);
      band.m.scale.x = band.m.scale.z = br;
      band.tex.repeat.x = Math.max(1, Math.round((TAU * br) / 28));
      band.tex.offset.x = (time * band.speed) / 28;
    }
    const key = ring.next.r < ring.r - 1 ? `${ring.next.x},${ring.next.y},${ring.next.r}` : '';
    if (key !== stage.nextKey) {
      stage.nextKey = key;
      stage.next.geometry.dispose();
      const dashes = [];
      if (key) {
        const n = Math.max(12, Math.floor((TAU * ring.next.r) / 28));
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          dashes.push(new THREE.BoxGeometry(16, 1, 4).rotateY(-a - Math.PI / 2).translate(ring.next.x + Math.cos(a) * ring.next.r, 1.2, ring.next.y + Math.sin(a) * ring.next.r));
        }
      }
      stage.next.geometry = dashes.length ? kit.merge(dashes) : new THREE.BufferGeometry();
    }
  }

  // ---- the animals ----
  const templates = new Map(), fighters = new Map();
  function fighterView(f) {
    if (fighters.has(f.id)) return fighters.get(f.id);
    const a = f.animal;
    if (!templates.has(a.id)) {
      const spec = animalSpec(a);
      templates.set(a.id, kit.buildModel(spec, { coat: spec.build.coat }));
    }
    const model = kit.rebind(templates.get(a.id).root.clone());
    const extras = new THREE.Group();
    const ball = new THREE.SphereGeometry(1, 16, 12);
    const shield = new THREE.Mesh(ball, kit.basic('#78dcff', { opacity: 0.28 }));
    const chill = new THREE.Mesh(ball, kit.basic('#a0dcff', { opacity: 0.35 }));
    const mine = new THREE.Mesh(flat(new THREE.RingGeometry(0.92, 1.1, 32)), kit.basic('#ffd23a'));
    extras.add(shield, chill, mine);
    scene.add(model.root, extras);
    const view = { model, rig: createRig(model), extras, shield, chill, mine };
    fighters.set(f.id, view);
    return view;
  }

  const screenAngle = (a) => Math.atan2(-Math.sin(a) * Math.sin(CAMERA.pitch), Math.cos(a));

  function drawFighters(world, viewerId, observer, time, dt) {
    for (const f of world.fighters) {
      const view = fighterView(f), seen = f.alive && canSee(observer, f);
      view.model.root.visible = view.extras.visible = seen;
      if (!seen) continue;
      const { lift, offset, melee, food } = view.rig.pose(f, time, dt);
      kit.setLook(view.model.root, f.flash > 0 ? 'flash' : f.hidden ? 'ghost' : 'normal');
      putFlat(shadows, f.x, 0.4, f.y, f.r * (lift ? 0.8 : 0.95), f.r * (lift ? 0.6 : 0.75));
      const mid = lift + f.r * 1.05;
      view.extras.position.set(f.x, 0, f.y);
      view.shield.visible = hasStatus(f, 'shield');
      view.shield.position.y = mid;
      view.shield.scale.setScalar(f.r * 1.45);
      view.chill.visible = hasStatus(f, 'chilled');
      view.chill.position.y = mid;
      view.chill.scale.setScalar(f.r * 1.2);
      view.mine.visible = f.id === viewerId;
      view.mine.position.y = 0.6;
      view.mine.scale.setScalar(f.r * 1.1);
      if (food) { // the held food, as a flat picture in the animal's hand
        view.model.bones.hand.getWorldPosition(tmp);
        const aim = food === 'hotdog' || food === 'chili';
        const rot = melee ? screenAngle(f.angle + offset) : aim ? screenAngle(f.angle) : 0;
        sprites.add(foodPic(food), tmp.x, tmp.y + 2, tmp.z, f.r * (melee ? 0.36 : 0.34) / FOOD_PX, { rot, opacity: f.hidden ? 0.5 : 1, order: 3 });
      }
      if (hasStatus(f, 'burn')) {
        for (let i = 0; i < 3; i++) sprites.add(dotPic(), f.x + (i - 1) * f.r * 0.55, mid + f.r + Math.abs(Math.sin(time * 9 + i * 2)) * 8, f.y, 10 - (i % 2) * 2, { color: i % 2 ? '#ffd23a' : '#ff5a1f', order: 4 });
      }
      if (hasStatus(f, 'stun')) {
        for (let i = 0; i < 3; i++) {
          const a = time * 5 + (i * TAU) / 3;
          sprites.add(dotPic(), f.x + Math.cos(a) * f.r * 0.8, lift + f.r * 2.6, f.y + Math.sin(a) * f.r * 0.8, 9, { color: '#ffd23a', order: 4 });
        }
      }
    }
  }

  // ---- the chef: a 3D hedgehog that turns to look at you, blinks, bobs and keeps its pot steaming ----
  const CHEF_SIZE = 24; // the same size the 2D view draws
  const chefModel = kit.buildModel(chefSpec(), { coat: 'fur' });
  chefModel.root.visible = false;
  scene.add(chefModel.root);
  let chefFacing = 0;
  function drawChef3d(chef, observer, time, dt) {
    const m = chefModel, b = m.bones;
    m.root.visible = chef.here;
    if (!chef.here) return;
    const look = observer ? facingFor(Math.atan2(observer.y - chef.y, observer.x - chef.x)) : 0;
    chefFacing += angleDiff(look, chefFacing) * Math.min(1, dt * 4);
    m.root.position.set(chef.x, Math.abs(Math.sin(time * 4)) * 1.5, chef.y);
    m.root.rotation.y = chefFacing;
    const breathe = 1 + 0.025 * Math.sin(time * 3);
    m.root.scale.set(CHEF_SIZE / Math.sqrt(breathe), CHEF_SIZE * breathe, CHEF_SIZE / Math.sqrt(breathe));
    b.hat.rotation.z = Math.sin(time * 2.2) * 0.08;
    const blink = isBlinking(7, time) ? 0.12 : 1;
    b.eyeL.scale.y = b.eyeR.scale.y = blink;
    putFlat(shadows, chef.x, 0.4, chef.y, CHEF_SIZE * 1.2, CHEF_SIZE);
    sprites.add(dotPic(), chef.x, 2, chef.y + 10, 150, { color: '#ffd23a', opacity: 0.25 + 0.1 * Math.sin(time * 3), order: 1 });
    m.root.updateMatrixWorld();
    b.pot.localToWorld(tmp.set(...STEAM_FROM));
    for (let i = 0; i < 3; i++) { // puffs of steam rising from the pot
      const k = (time * 0.8 + i / 3) % 1;
      sprites.add(dotPic(), tmp.x + Math.sin(k * 9 + i) * 4, tmp.y + k * 30, tmp.z, 6 + k * 8, { color: '#ffffff', opacity: 0.75 * (1 - k), order: 4 });
    }
  }

  // ---- loot, flying food, splats and sparkles ----
  function drawThings(world, fx, observer, time, dt) {
    for (const item of world.loot) {
      const bob = Math.sin(time * 3 + item.id) * 3, y = 18 + bob;
      putFlat(shadows, item.x, 0.4, item.y, 14, 6);
      const glow = item.kind === 'box' ? null : item.kind === 'armor' ? (item.piece.level > 1 ? LEVEL_TRIM[item.piece.level - 1] : '#ffffff') : QUALITY[item.weapon.tier].color;
      if (glow) sprites.add(dotPic(), item.x, y, item.y - 2, 46, { color: glow, opacity: 0.35 + 0.2 * Math.sin(time * 4 + item.id), order: 1 });
      sprites.add(lootPic(item), item.x, y, item.y, 11 / ICON_PX, { rot: item.kind === 'box' ? Math.sin(time * 3 + item.id) * 0.08 : 0, order: 2 });
    }
    drawChef3d(world.chef, observer, time, dt);
    for (const s of world.shots) {
      const food = FOODS[s.food];
      if (food.kind === 'lob') {
        const h = Math.sin(Math.PI * Math.min(1, s.travelled / s.maxDist)) * (s.food === 'kernel' ? 30 : 70);
        putFlat(shadows, s.x, 0.4, s.y, s.r, s.r * 0.6);
        sprites.add(foodPic(s.food), s.x, 14 + h, s.y, (s.r * 2) / (FOOD_PX * 2), { rot: (SPIN[s.food] || 0) * time, order: 3 });
      } else if (s.food === 'boba' || s.food === 'seeds') {
        sprites.add(dotPic(), s.x, 22, s.y, s.r * 2.6, { color: s.food === 'boba' ? '#3b2a22' : '#2a1a14', order: 3 });
      } else if (s.food === 'chili') {
        const grow = 1 + s.travelled / 120;
        sprites.add(dotPic(), s.x, 22, s.y, s.r * grow * 2.4, { color: '#ff5a1f', opacity: 0.8, order: 3 });
        sprites.add(dotPic(), s.x, 22, s.y + 1, s.r * grow * 1.2, { color: '#ffd23a', order: 4 });
      } else {
        const rot = s.food === 'hotdog' ? screenAngle(Math.atan2(s.dy, s.dx)) : (SPIN[s.food] || 0) * time;
        sprites.add(foodPic(s.food), s.x, 22, s.y, (s.r * 2) / (FOOD_PX * 2), { rot, order: 3 });
        if (food.kind === 'sticky' && Math.sin(time * (s.fuse < 0.6 ? 40 : 14)) > 0) sprites.add(dotPic(), s.x, 22 + s.r, s.y, 9, { color: '#ff3a2a', order: 4 });
      }
    }
    for (const h of world.hazards) {
      if (h.kind === 'banana') {
        sprites.add(foodPic('banana'), h.x, 8, h.y, 9 / FOOD_PX, { rot: h.x * 0.37, opacity: Math.min(1, h.life), order: 2 });
        continue;
      }
      const shrink = Math.min(1, h.life);
      putFlat(hazards[h.kind] || hazards.mud, h.x, 0.9, h.y, h.r * shrink, h.r * 0.7 * shrink);
      if (h.kind === 'musk') {
        for (let i = 0; i < 5; i++) {
          const a = i * 0.9 + time * 0.5;
          sprites.add(dotPic(), h.x + Math.cos(a) * h.r * 0.6, 14 + Math.sin(time + i) * 4, h.y + Math.sin(a * 1.3) * h.r * 0.4, 18, { color: '#fff8dc', opacity: 0.5 * shrink, order: 2 });
        }
      }
    }

    const camQ = camera.quaternion;
    for (const p of fx.particles) {
      if (particles.count >= LIMITS.particles) break;
      const size = p.size * Math.min(1, p.life * 2.5);
      tmpM.compose(tmp.set(p.x, 10 + p.life * 30, p.y), camQ, new THREE.Vector3(size, size, size));
      particles.setMatrixAt(particles.count, tmpM);
      particles.setColorAt(particles.count++, tmpC.set(p.color.startsWith('rgba') ? '#ffffff' : p.color));
    }
    if (fx.decals !== decals.userData.list || fx.decals.length !== decals.userData.length || fx.decals[0] !== decals.userData.first) {
      decals.userData = { list: fx.decals, length: fx.decals.length, first: fx.decals[0] };
      decals.count = 0;
      for (const d of fx.decals) for (const [bx, by, br] of d.blobs) putFlat(decals, d.x + bx, 0.7, d.y + by, br, br, d.color);
      finish(decals);
    }
    fx.lines.forEach((l, i) => {
      const m = poolMesh(lines, i, lineGeo), len = distXY(l.x, l.y, l.tx, l.ty);
      m.material.color.set(l.color || '#ff7eb6');
      m.material.opacity = 1;
      m.position.set(l.x, 22, l.y);
      m.rotation.set(0, -Math.atan2(l.ty - l.y, l.tx - l.x), 0);
      m.scale.set(len, l.width || 8, l.width || 8);
    });
    for (let i = fx.lines.length; i < lines.length; i++) lines[i].visible = false;
    fx.rings.forEach((r, i) => {
      const m = poolMesh(rings, i, ringGeo), k = r.r * (1.2 - r.life / 0.35);
      m.material.color.set(r.color);
      m.material.opacity = r.life / 0.35;
      m.position.set(r.x, 2, r.y);
      m.scale.set(k, 1, k);
    });
    for (let i = fx.rings.length; i < rings.length; i++) rings[i].visible = false;
  }

  // ---- the camera: tilted, following the same point as the 2D camera ----
  function placeCamera(cam) {
    const viewH = cam.height / cam.zoom, viewW = cam.width / cam.zoom, aspect = cam.width / Math.max(1, cam.height), t = Math.tan((CAMERA.fov * Math.PI) / 360);
    // wide screens: fit the height, as 2D does; tall phones: split the difference, so your animal isn't tiny
    const span = aspect >= 1 ? viewH : Math.sqrt(viewW * viewH);
    const dist = (span * CAMERA.fill * Math.sin(CAMERA.pitch)) / (2 * t);
    const tx = cam.x + cam.ox, tz = cam.y + cam.oy;
    camera.aspect = aspect;
    camera.position.set(tx, dist * Math.sin(CAMERA.pitch), tz + dist * Math.cos(CAMERA.pitch));
    camera.lookAt(tx, 0, tz);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    scene.fog.near = dist * 1.5;
    scene.fog.far = dist * 4.5;
  }

  const ray = new THREE.Raycaster(), aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -CAMERA.aimHeight), ndc = new THREE.Vector2();
  /** The field point under the mouse, for aiming (a ray from the camera to body height). */
  function toWorld(sx, sy) {
    ndc.set((sx / width) * 2 - 1, -(sy / height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.ray.intersectPlane(aimPlane, tmp);
    return hit ? { x: hit.x, y: hit.z } : { x: camera.position.x, y: camera.position.z - 5000 };
  }

  const project = (x, y, z) => {
    tmp.set(x, y, z).project(camera);
    return tmp.z > 1 ? null : { x: ((tmp.x + 1) / 2) * width, y: ((1 - tmp.y) / 2) * height };
  };

  // ---- names, health bars and damage numbers, drawn flat on top ----
  function drawOverlay(world, fx, viewerId, observer) {
    const c = overlay;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const item of world.loot) {
      if (item.kind !== 'weapon') continue;
      const p = project(item.x, 0, item.y);
      if (!p || p.x < -20 || p.y < -20 || p.x > width + 20 || p.y > height + 20) continue;
      const k = freshness(item.weapon);
      c.fillStyle = 'rgba(42,26,20,.8)';
      c.fillRect(p.x - 14, p.y + 6, 28, 4);
      c.fillStyle = k > 0.5 ? '#7be05a' : k > 0.2 ? '#ffd23a' : '#ff5a3a';
      c.fillRect(p.x - 14, p.y + 6, 28 * k, 4);
    }
    const chef = world.chef;
    if (chef.here) {
      const p = project(chef.x, CHEF_SIZE * 4.2, chef.y);
      if (p) outlinedText(c, `Chef · ${chef.uses} left`, p.x, p.y, 15, '#fff', 'center');
    }
    for (const f of world.fighters) {
      if (!f.alive || f.id === viewerId || !canSee(observer, f)) continue;
      const view = fighters.get(f.id), lift = view ? view.model.root.position.y : 0, p = project(f.x, lift + f.r * 2.5, f.y);
      if (!p) continue;
      outlinedText(c, f.name || f.animal.name, p.x, p.y - 8, 13, '#fff', 'center');
      c.fillStyle = '#2a1a14';
      c.fillRect(p.x - 20, p.y - 4, 40, 6);
      c.fillStyle = f.hp / f.maxHp > 0.35 ? '#7be05a' : '#ff5a3a';
      c.fillRect(p.x - 19, p.y - 3, 38 * Math.max(0, f.hp / f.maxHp), 4);
    }
    for (const f of fx.floats) {
      const p = project(f.x, 40 + (1.1 - f.life) * 40, f.y + 40);
      if (!p) continue;
      c.globalAlpha = Math.min(1, f.life * 2);
      outlinedText(c, f.text, p.x, p.y, f.text.length > 4 ? 16 : 18, f.color, 'center');
    }
    c.globalAlpha = 1;
  }

  let lastTime = 0;
  return {
    kind: '3d',
    resize(w, h, ratio) {
      [width, height, dpr] = [w, h, ratio];
      gl.setPixelRatio(ratio);
      gl.setSize(w, h, false);
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    },
    render(world, fx, cam, viewerId, observer, time) {
      const dt = Math.min(0.1, Math.max(0, time - lastTime));
      lastTime = time;
      if (!stage || stage.world !== world) buildStage(world);
      lastCam = cam;
      cam.toWorld = toWorld;
      placeCamera(cam);
      sprites.begin();
      shadows.count = particles.count = 0;
      for (const m of Object.values(hazards)) m.count = 0;
      updateStage(world, observer, time);
      drawFighters(world, viewerId, observer, time, dt);
      drawThings(world, fx, observer, time, dt);
      sprites.end();
      [shadows, particles, ...Object.values(hazards)].forEach(finish);
      gl.render(scene, camera);
      drawOverlay(world, fx, viewerId, observer);
    },
    destroy() {
      if (lastCam?.toWorld === toWorld) delete lastCam.toWorld;
      gl.dispose();
      glCanvas.remove();
      overlay.setTransform(1, 0, 0, 1, 0, 0);
      overlay.clearRect(0, 0, canvas.width, canvas.height);
    },
    /** For checks and tests: how many objects the last frame drew. */
    stats: () => ({ calls: gl.info.render.calls, triangles: gl.info.render.triangles, materials: kit.materialCount() }),
  };
}
