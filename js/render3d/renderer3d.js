/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The 3D renderer. The game rules run on a flat 2D field; this only redraws that state each
// frame: the field's x stays x, its y becomes depth, and height is just for show (hops, leaps).
// Three camera views (cam.view): 'top' (tilted, from above), 'third' (behind your animal) and
// 'first' (through its eyes). The views all play by exactly the same rules.
// The 2D canvas stays on top of the 3D picture for names, health bars and damage numbers.
import { lineOfSight } from '../world/map.js';
import { DROP, REVIVE, FIGHTER } from '../core/config.js';
import { balloonParts, leafParts, crateParts } from './sky3d.js';
import { THEMES } from '../world/themes.js';
import { FOODS } from '../items/foods.js';
import { QUALITY, freshness } from '../items/quality.js';
import { activeWeapon, isDualWield, comboOf } from '../items/inventory.js';
import { hasStatus } from '../fighters/status.js';
import { canSee } from '../render/sight.js';
import { distXY, TAU, angleDiff } from '../shared/math.js';
import { outlinedText } from '../shared/canvas.js';
import { LEVEL_TRIM } from '../render2d/sprites.js';
import { createKit } from './kit3d.js';
import { animalSpec } from './animals3d.js';
import { createRig, isBlinking, facingFor } from './rig3d.js';
import { chefSpec, STEAM_FROM } from './chef3d.js';
import { FOOD_MODELS, ARMOR_MODELS, SHOT_MODEL, LONG_FOODS } from './foods3d.js';
import { STAGES, propParts, wallParts, coverParts, edgeParts, sceneryParts, cliffParts } from './stage3d.js';
import { buildingParts, kitchenParts, cardParts } from './buildings3d.js';
import { heightAt } from '../world/terrain.js';
import { insideBuilding, roofOver } from '../world/buildings.js';
import { RING_WARN } from '../world/ring.js';
import { options } from '../shared/options.js';
import { pathDistance } from '../world/places.js';
import { PLACES } from '../core/config.js';

export const CAMERA = { fov: 40, pitch: (50 * Math.PI) / 180, fill: 0.78, aimHeight: 20 };
// Behind-the-back and eye-level cameras. far: past this, things are faded out by fog and not drawn.
export const VIEWS = {
  third: { fov: 60, back: 220, up: 125, ahead: 210, lookAt: 70, near: 10, fogNear: 700, far: 2600 }, // your animal sits low in the frame, the crosshair clear above it
  first: { fov: 72, eye: 1.5, bob: 1.6, near: 2, fogNear: 500, far: 2300 },
};
const TEAM_RING = { me: '#ffd23a', mate: '#4aa8ff' };
const STALE_NEAR = 260; // freshness bars show on loot this close to you
const FOE_NAME = '#ff6b5a'; // rivals' names are red, so friend and foe are easy to tell apart
export const PING_LOOK = { enemy: ['#ff4a3a', 'Rival'], loot: ['#ffd23a', 'Loot'], go: ['#4aa8ff', 'Go here'] };
const COMPASS = { width: 340, span: Math.PI * 0.75 }; // span: how much of the circle the bar shows
const METRES = 10; // field pixels per "metre" for distances on pings
const isPov = (cam) => cam.view === 'third' || cam.view === 'first';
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
  // ---- the ground's hills: everything on the field stands on the ground height under it ----
  let here = null; // the world being drawn
  // where the compass sits, set by the page's layout (css/style.css: --compass-top, --compass-width)
  const layout = { compassTop: 84, compassWidth: 0.5 };
  const readLayout = () => {
    if (typeof getComputedStyle !== 'function') return;
    const css = getComputedStyle(document.documentElement);
    layout.compassTop = parseFloat(css.getPropertyValue('--compass-top')) || 84;
    layout.compassWidth = parseFloat(css.getPropertyValue('--compass-width')) || 0.5;
  };
  const gy = (x, z) => (here?.terrain ? heightAt(here.terrain, x, z) : 0);
  const UP = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3();
  /** Which way the ground faces at a point (for laying flat things on a slope). */
  const groundNormal = (x, z) => nrm.set(gy(x - 8, z) - gy(x + 8, z), 16, gy(x, z - 8) - gy(x, z + 8)).normalize();
  /** A list of shapes, raised to stand on the ground at (x, z). sink: how far to bury the base. */
  const onGround = (parts, x, z, sink = 0) => {
    const h = gy(x, z) - sink;
    return h ? parts.map((q) => ({ ...q, at: [q.at[0], q.at[1] + h, q.at[2]] })) : parts;
  };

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
      /** y is height above the ground there, unless abs (a point already in the 3D world). */
      add(map, x, y, z, size, { rot = 0, opacity = 1, color = '#ffffff', order = 0, abs = false } = {}) {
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
        s.position.set(x, abs ? y : y + gy(x, z), z);
        s.scale.set(size, size, 1);
        return s;
      },
    };
  }
  const sprites = spritePool();
  // 3D food models (foods3d.js): one template per food, copied as often as a frame needs
  const foodModels = new Map();
  function foodAt(type) {
    let e = foodModels.get(type);
    if (!e) {
      const [slot, level] = type.startsWith('armor:') ? type.slice(6).split(':') : [];
      const parts = slot ? ARMOR_MODELS[slot]?.(+level) : FOOD_MODELS[type]?.();
      if (!parts) return null;
      e = { template: kit.buildStatic(parts, { outlineWidth: 0.07 }), list: [], used: 0 };
      foodModels.set(type, e);
    }
    if (e.used === e.list.length) {
      const g = e.template.clone();
      scene.add(g);
      e.list.push(g);
    }
    const g = e.list[e.used++];
    g.visible = true;
    g.rotation.set(0, 0, 0);
    kit.setLook(g, 'normal');
    return g;
  }
  const foodsBegin = () => { for (const e of foodModels.values()) e.used = 0; };
  const foodsEnd = () => { for (const e of foodModels.values()) for (let i = e.used; i < e.list.length; i++) e.list[i].visible = false; };
  /** Puts a food model at a 3D point; y is height above the ground there unless abs. */
  const putFood = (type, x, y, z, size, abs = false) => {
    const g = foodAt(type);
    if (!g) return null;
    g.position.set(x, abs ? y : y + gy(x, z), z);
    g.scale.setScalar(size);
    return g;
  };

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
    // laid on the ground, tilted with the slope
    tmpM.compose(tmp.set(x, y + gy(x, z), z), here?.terrain ? tmpQ.setFromUnitVectors(UP, groundNormal(x, z)) : tmpQ.identity(), new THREE.Vector3(rx, 1, rz));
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
    if (t.cobbles) { // rows of rounded cobblestones
      g.strokeStyle = t.groundSpecks[2];
      g.lineWidth = 1.5 * k;
      for (let row = 0; row < 10; row++) for (let col = 0; col < 10; col++) {
        const x = (col + (row % 2) * 0.5) * 16 * k, y = row * 16 * k;
        g.fillStyle = t.groundSpecks[(row + col) % 2];
        g.beginPath();
        g.ellipse(x, y + 8 * k, 7 * k, 6 * k, rand() * 0.6, 0, TAU);
        g.fill();
        g.stroke();
      }
    }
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

  /** The field's ground, shaped by its hills; slopes are a little darker so hills read clearly. */
  /** 0 to 1: how much a ground point is dirt path or village plaza (soft at the edges). */
  function pathiness(world, x, y) {
    let k = 0;
    if (world.paths?.length) k = Math.max(k, 1 - (pathDistance(world.paths, x, y) - PLACES.pathWidth * 0.35) / (PLACES.pathWidth * 0.3));
    for (const p of world.places || []) if (p.kind === 'village') k = Math.max(k, 1 - (distXY(p.x, p.y, x, y) - PLACES.plaza * 0.85) / (PLACES.plaza * 0.3));
    return Math.max(0, Math.min(1, k));
  }
  /** Big soft patches of lighter and darker ground (looks only, the same every time for a map). */
  const patchy = (x, y, seed) => 1 + 0.045 * Math.sin(x / 410 + seed) * Math.cos(y / 370 - seed * 0.7) + 0.03 * Math.sin((x + y) / 190 + seed * 1.3);
  function groundGeometry(world) {
    const t = world.terrain, size = world.size;
    // vertex colours multiply the ground picture: paths and plazas are pulled toward the theme's path colour
    const base = new THREE.Color(THEMES[world.theme].ground), dirt = new THREE.Color((STAGES[world.theme] || STAGES.chocolate).path || '#c9a46a');
    const tint = [dirt.r / Math.max(0.05, base.r), dirt.g / Math.max(0.05, base.g), dirt.b / Math.max(0.05, base.b)], seed = (world.seed % 97) / 9;
    if (!t) return flat(new THREE.PlaneGeometry(size, size)).translate(size / 2, 0, size / 2).setAttribute('color', new THREE.Float32BufferAttribute(new Array(4 * 3).fill(1), 3));
    const { n, cell, h } = t, pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), col = new Float32Array(n * n * 3), index = [];
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const k = j * n + i, x = Math.min(i * cell, size), z = Math.min(j * cell, size);
        pos.set([x, h[k], z], k * 3);
        uv.set([x / size, 1 - z / size], k * 2);
        const sx = (h[k + (i < n - 1 ? 1 : 0)] - h[k - (i > 0 ? 1 : 0)]) / cell, sz = (h[k + (j < n - 1 ? n : 0)] - h[k - (j > 0 ? n : 0)]) / cell;
        const shade = (1 - Math.min(0.28, Math.hypot(sx, sz) * 0.35) + Math.min(0.06, h[k] / 2000)) * patchy(x, z, seed), p = pathiness(world, x, z);
        col.set([shade * (1 + (tint[0] - 1) * p), shade * (1 + (tint[1] - 1) * p), shade * (1 + (tint[2] - 1) * p)], k * 3);
        if (i < n - 1 && j < n - 1) index.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }

  // The marching-ant ring is painted onto the ground itself, so it follows every hill: a dark tint
  // outside the ring, a band of marching ants along its edge and a dashed line for the next circle.
  const ringU = { uRing: { value: new THREE.Vector3(0, 0, 1e6) }, uNext: { value: new THREE.Vector3(0, 0, 0) }, uTime: { value: 0 } };
  function ringGround(material) {
    material.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, ringU);
      sh.vertexShader = 'varying vec3 vGround;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vGround = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'uniform vec3 uRing;\nuniform vec3 uNext;\nuniform float uTime;\nvarying vec3 vGround;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
  float rd = distance(vGround.xz, uRing.xy);
  if (rd > uRing.z) gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.27, 0.09, 0.04), 0.42);
  if (abs(rd - uRing.z) < 10.0) {
    float ant = fract(atan(vGround.z - uRing.y, vGround.x - uRing.x) * uRing.z / 22.0 - uTime * 1.6);
    if (ant < 0.45) gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.16, 0.07, 0.03), 0.9);
  }
  if (uNext.z > 0.0) {
    float nd = abs(distance(vGround.xz, uNext.xy) - uNext.z);
    if (nd < 3.0 && fract(atan(vGround.z - uNext.y, vGround.x - uNext.x) * uNext.z / 28.0) < 0.55) gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0), 0.85);
  }`);
    };
    return material;
  }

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

    const size = world.size;
    const ground = new THREE.Mesh(groundGeometry(world), ringGround(new THREE.MeshLambertMaterial({ map: repeating(groundPicture(world.theme, theme).clone(), size / 160), vertexColors: true })));
    const outside = new THREE.Mesh(flat(new THREE.PlaneGeometry(size * 7, size * 7)), new THREE.MeshLambertMaterial({ color: theme.outside }));
    outside.position.set(size / 2, -1, size / 2);
    group.add(ground, outside);

    const decorMat = new THREE.MeshLambertMaterial({ map: repeating(decorPicture(world.theme, theme).clone(), 1) });
    const solid = [...edgeParts(theme.edge, size), ...sceneryParts(world.theme, theme, size)];
    for (const m of world.terrain?.mesas || []) solid.push(...cliffParts(m, theme.terrain?.cliff || '#8a8070', gy));
    for (const d of world.decor) {
      solid.push({ shape: 'box', at: [d.x, gy(d.x, d.y) + 0.6, d.y], size: [d.w, 1, d.h], dir: [0, 1, 0], normal: [-Math.sin(d.angle), 0, Math.cos(d.angle)], material: decorMat, line: false, uvScale: [d.w / 36, d.h / 36] });
    }
    const canopies = [], covers = [], fakeWalls = [], houses = [];
    // buildings: walls (one group each, so they can fade when they hide you) and a roof that lifts off
    for (const b of world.buildings || []) {
      const parts = buildingParts(b, world.walls.filter((w) => w.bld === b.id), world.obstacles.filter((o) => o.bld === b.id)), cx = b.x + b.w / 2, cz = b.y + b.h / 2;
      const walls = kit.buildStatic(onGround(parts.solid, cx, cz, 2)), roof = parts.roof.length ? kit.buildStatic(onGround(parts.roof, cx, cz, 2)) : null;
      group.add(walls);
      if (roof) group.add(roof);
      houses.push({ b, walls, roof, r: Math.hypot(b.w, b.h) / 2 });
    }
    for (const o of world.obstacles) {
      if (o.bld !== undefined) continue;
      const parts = propParts(o, theme.props[o.prop]);
      solid.push(...onGround(parts.solid, o.x, o.y, 4));
      if (parts.canopy.length) {
        const g = kit.buildStatic(onGround(parts.canopy, o.x, o.y, 4));
        group.add(g);
        canopies.push({ g, o });
      }
    }
    for (const w of world.walls) {
      if (w.bld !== undefined) continue;
      const wx = w.x + w.w / 2, wz = w.y + w.h / 2;
      if (!w.fake) {
        solid.push(...onGround(wallParts(w, theme.wall), wx, wz, 2));
        continue;
      }
      const g = kit.buildStatic(onGround(wallParts(w, theme.wall), wx, wz, 2));
      group.add(g);
      fakeWalls.push({ g, w });
    }
    for (const b of world.cover) {
      const g = kit.buildStatic(onGround(coverParts(b, theme.cover), b.x, b.y, 3));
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
      g.position.set(b.x, gy(b.x, b.y), b.y);
      g.add(rim, hole);
      group.add(g);
      return { g, b, rim, hole };
    });

    // the ring's wall: a reddish haze of ants rising off the ground, see-through, fading upward
    const wallPic = picture('antwall', 64, (g, sz) => {
      const grad = g.createLinearGradient(0, sz, 0, 0);
      grad.addColorStop(0, 'rgba(90,24,10,.55)');
      grad.addColorStop(0.35, 'rgba(160,50,20,.22)');
      grad.addColorStop(1, 'rgba(160,50,20,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, sz, sz);
    });
    const antWall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 128, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ map: wallPic, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    antWall.renderOrder = 2;
    antWall.frustumCulled = false;
    group.add(antWall);
    // the recovery kitchens
    const kitchens = world.kitchens.map((k) => {
      const g = kit.buildStatic(onGround(kitchenParts(), k.x, k.y, 2).map((q) => ({ ...q, at: [q.at[0] + k.x, q.at[1], q.at[2] + k.y] })));
      group.add(g);
      return { g, k };
    });

    scene.add(group);
    stage = { world, group, canopies, covers, fakeWalls, houses, burrows, antWall, kitchens };
  }

  /** Is the field point (x, y) within r of the line from the camera to the animal it follows? */
  function blocksView(cam, observer, x, y, r) {
    if (!isPov(cam) || !observer) return false;
    const ax = camera.position.x, ay = camera.position.z, vx = observer.x - ax, vy = observer.y - ay, len2 = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / len2));
    return distXY(ax + vx * t, ay + vy * t, x, y) < r;
  }
  /** In the third and first person views, things past the fog aren't drawn at all. */
  const inRange = (cam, x, y, r = 0) => !isPov(cam) || distXY(camera.position.x, camera.position.z, x, y) < VIEWS[cam.view].far + r;

  function updateStage(world, observer, time, cam) {
    const near = (x, y, r) => observer && distXY(observer.x, observer.y, x, y) < r;
    for (const { g, o } of stage.canopies) {
      g.visible = inRange(cam, o.x, o.y, o.r);
      if (g.visible) kit.setLook(g, near(o.x, o.y, o.r + 10) || blocksView(cam, observer, o.x, o.y, o.r + 20) ? 'fade' : 'normal');
    }
    for (const { g, b } of stage.covers) {
      g.visible = inRange(cam, b.x, b.y, b.r);
      if (g.visible) kit.setLook(g, near(b.x, b.y, b.r) || blocksView(cam, observer, b.x, b.y, b.r * 0.8) ? 'fade' : 'normal');
    }
    // a roof fades when you're under it or it's between the camera and you, and in first person it's gone
    for (const { b, walls, roof, r } of stage.houses) {
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2, shown = inRange(cam, cx, cy, r);
      walls.visible = shown;
      if (roof) roof.visible = shown;
      if (!shown) continue;
      const inside = observer && insideBuilding(b, observer.x, observer.y, 6);
      const hides = blocksView(cam, observer, cx, cy, r * 0.7);
      if (b.kind !== 'banca') kit.setLook(walls, hides && !inside && cam.view !== 'first' ? 'fade' : 'normal');
      if (!roof) continue;
      roof.visible = !(inside && cam.view === 'first');
      if (roof.visible) kit.setLook(roof, inside || hides || (cam.view === 'top' && near(cx, cy, r + 20)) ? 'fade' : 'normal');
    }
    for (const { g, w } of stage.fakeWalls) {
      const shimmer = !w.found && near(w.x + w.w / 2, w.y + w.h / 2, 140);
      kit.setLook(g, w.found ? 'ghost' : shimmer ? 'shimmer' : 'normal');
    }
    for (const { b, rim, hole } of stage.burrows) {
      const opacity = b.found ? 1 : near(b.x, b.y, 160) ? 0.35 : 0.1;
      rim.material = kit.basic('#7a5532', { opacity });
      hole.material = kit.basic('#2a1a10', { opacity });
    }
    const { ring } = world, r = Math.max(1, ring.r);
    ringU.uRing.value.set(ring.x, ring.y, r);
    ringU.uNext.value.set(ring.next.x, ring.next.y, ring.next.r < ring.r - 1 ? ring.next.r : 0);
    ringU.uTime.value = time;
    stage.antWall.position.set(ring.x, -30, ring.y);
    stage.antWall.scale.set(r, 230 + (world.terrain?.max || 0), r);
    for (const { g, k } of stage.kitchens) {
      g.visible = inRange(cam, k.x, k.y, 60);
      if (g.visible) kit.setLook(g, k.used ? 'ghost' : 'normal');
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


  function drawFighters(world, viewerId, observer, time, dt, cam) {
    const myTeam = world.fighters[viewerId]?.team ?? -1;
    for (const f of world.fighters) {
      const view = fighterView(f);
      // in first person you look out of the eyes of the animal you follow, so its body is hidden
      // riders are inside the balloon's basket, so they aren't drawn
      const seen = f.alive && f.air?.phase !== 'ride' && canSee(observer, f) && inRange(cam, f.x, f.y) && !(cam.view === 'first' && f === observer);
      view.model.root.visible = view.extras.visible = seen;
      if (!seen) continue;
      const { lift, offset, melee, food } = view.rig.pose(f, time, dt), base = gy(f.x, f.y);
      view.model.root.position.y += base;
      if (f.air) view.model.root.position.y += f.air.z; // gliding down
      else if (f.glide) view.model.root.position.y += Math.max(0, f.glide.h - base); // floating down off a cliff
      if (f.downed) { // knocked down: lying on its front
        view.model.bones.spin.rotation.x = 1.25;
        view.model.root.position.y = base;
      }
      // anyone right in front of a third or first person camera fades, so they don't block the view
      const close = isPov(cam) && f !== observer && camera.position.distanceTo(view.model.root.position) < 150;
      kit.setLook(view.model.root, f.flash > 0 ? 'flash' : f.hidden || close ? 'ghost' : 'normal');
      putFlat(shadows, f.x, 0.4, f.y, f.r * (lift ? 0.8 : 0.95), f.r * (lift ? 0.6 : 0.75));
      const mid = lift + f.r * 1.05;
      view.extras.position.set(f.x, base, f.y);
      view.shield.visible = hasStatus(f, 'shield');
      view.shield.position.y = mid;
      view.shield.scale.setScalar(f.r * 1.45);
      view.chill.visible = hasStatus(f, 'chilled');
      view.chill.position.y = mid;
      view.chill.scale.setScalar(f.r * 1.2);
      const mate = f.team === myTeam && f.id !== viewerId;
      view.mine.visible = f.id === viewerId || mate;
      view.mine.material = kit.basic(mate ? TEAM_RING.mate : TEAM_RING.me);
      view.mine.position.y = 0.6;
      view.mine.scale.setScalar(f.r * 1.1);
      if (food) { // the held food, a little 3D model in the animal's hand, pointing where it swings or aims
        view.model.bones.hand.getWorldPosition(tmp);
        const long = LONG_FOODS.has(food), g = putFood(food, tmp.x, tmp.y + 2, tmp.z, f.r * (long ? 0.42 : 0.3), true);
        if (g) {
          g.rotation.y = Math.PI / 2 - (melee ? f.angle + offset : f.angle);
          kit.setLook(g, f.hidden ? 'ghost' : 'normal');
        }
        const pair = melee && (isDualWield(f) || comboOf(f));
        if (pair) { // dual wielding or a combo pair: the other food in the other paw, mirrored across the body
          const other = f.slots[1 - f.active]?.type || food, otherLong = LONG_FOODS.has(other);
          const ux = Math.cos(f.angle), uz = Math.sin(f.angle), vx = tmp.x - f.x, vz = tmp.z - f.y, along = vx * ux + vz * uz;
          const twin = putFood(other, f.x + 2 * along * ux - vx, tmp.y + 2, f.y + 2 * along * uz - vz, f.r * (otherLong ? 0.42 : 0.3), true);
          if (twin) {
            twin.rotation.y = Math.PI / 2 - (f.angle - offset);
            kit.setLook(twin, f.hidden ? 'ghost' : 'normal');
          }
        }
      }
      if (!f.downed) drawWorn(view, f);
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

  // ---- worn armor: the melon helmet on the head, the waffle vest on the chest, loafers on the feet ----
  const WORN = { head: { up: 0.45, size: 0.72 }, body: { ahead: 0.6, size: 0.42 }, feet: { size: 0.9 } };
  const wornAt = new THREE.Vector3();
  function drawWorn(view, f) {
    const a = f.armor, b = view.model.bones, turn = view.model.root.rotation.y, look = f.hidden ? 'ghost' : 'normal';
    const put = (slot, x, y, z, size) => {
      const g = putFood(`armor:${slot}:${a[slot].level}`, x, y, z, size, true);
      if (g) { g.rotation.y = turn; kit.setLook(g, look); }
    };
    if (a?.head) {
      b.head.getWorldPosition(wornAt);
      put('head', wornAt.x, wornAt.y + f.r * WORN.head.up, wornAt.z, f.r * WORN.head.size);
    }
    if (a?.body) {
      b.body.getWorldPosition(wornAt);
      put('body', wornAt.x + Math.sin(turn) * f.r * WORN.body.ahead, wornAt.y, wornAt.z + Math.cos(turn) * f.r * WORN.body.ahead, f.r * WORN.body.size);
    }
    if (a?.feet) {
      b.footL.getWorldPosition(wornAt);
      const lx = wornAt.x, ly = wornAt.y, lz = wornAt.z;
      b.footR.getWorldPosition(wornAt);
      put('feet', (lx + wornAt.x) / 2, (ly + wornAt.y) / 2, (lz + wornAt.z) / 2, f.r * WORN.feet.size);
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
    m.root.position.set(chef.x, gy(chef.x, chef.y) + Math.abs(Math.sin(time * 4)) * 1.5, chef.y);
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
      sprites.add(dotPic(), tmp.x + Math.sin(k * 9 + i) * 4, tmp.y + k * 30, tmp.z, 6 + k * 8, { color: '#ffffff', opacity: 0.75 * (1 - k), order: 4, abs: true });
    }
  }

  // ---- the sky: the Fiesta Balloon, gliders' banana leaves, delivery crates and pings ----
  const balloon = kit.buildStatic(balloonParts());
  balloon.visible = false;
  scene.add(balloon);
  const leafModel = kit.buildStatic(leafParts(), { outlineWidth: 0.07 }), crateModel = kit.buildStatic(crateParts());
  const leaves = [], crates = [];
  const pooled = (list, model) => (i) => {
    while (list.length <= i) {
      const g = model.clone();
      scene.add(g);
      list.push(g);
    }
    list[i].visible = true;
    return list[i];
  };
  const cardModel = kit.buildStatic(cardParts()), cards = [];
  const leafAt = pooled(leaves, leafModel), crateAt = pooled(crates, crateModel), cardAt = pooled(cards, cardModel);

  function drawSky(world, time, cam, viewerTeam, observer) {
    const d = world.drop;
    balloon.visible = Boolean(d && !d.done);
    if (balloon.visible) {
      balloon.position.set(d.x, DROP.height + 70 + Math.sin(time * 1.3) * 4, d.y);
      balloon.rotation.y = -d.angle;
      putFlat(shadows, d.x, 0.4, d.y, 90, 90);
    }
    let n = 0;
    for (const f of world.fighters) {
      const off = f.glide && !f.air; // floating down off a cliff
      if (!f.alive || (f.air?.phase !== 'glide' && !off) || !inRange(cam, f.x, f.y)) continue;
      const g = leafAt(n++);
      g.position.set(f.x, off ? Math.max(f.glide.h, gy(f.x, f.y)) : gy(f.x, f.y) + f.air.z, f.y);
      g.scale.setScalar(f.r);
      g.rotation.set(Math.sin(time * 2.6 + f.id) * 0.1, facingFor(f.angle), Math.sin(time * 2 + f.id) * 0.08);
      kit.setLook(g, f === observer && cam.view === 'third' ? 'fade' : 'normal'); // your own leaf doesn't hide the view ahead
      putFlat(shadows, f.x, 0.4, f.y, f.r * 0.7, f.r * 0.5);
    }
    for (let i = n; i < leaves.length; i++) leaves[i].visible = false;
    let c = 0;
    for (const crate of world.airdrops) {
      const g = crateAt(c++);
      g.position.set(crate.x, gy(crate.x, crate.y) + crate.z, crate.y);
      g.rotation.set(0, time * 0.3, Math.sin(time * 1.5) * 0.06);
      putFlat(shadows, crate.x, 0.4, crate.y, 26, 22);
      for (let k = 0; k < 8; k++) { // a yellow smoke column marks where it will land
        const h = (time * 60 + k * 40) % 320;
        sprites.add(dotPic(), crate.x + Math.sin(k + time) * 6, h, crate.y, 26 + h * 0.08, { color: '#ffd23a', opacity: 0.45 * (1 - h / 320), order: 2 });
      }
    }
    for (let i = c; i < crates.length; i++) crates[i].visible = false;
    for (const pg of world.pings) { // a beam of light on each of your team's pings
      if (pg.team !== viewerTeam || !inRange(cam, pg.x, pg.y)) continue;
      const fade = Math.min(1, pg.life);
      for (let k = 0; k < 6; k++) sprites.add(dotPic(), pg.x, 8 + k * 22, pg.y, 18 - k, { color: PING_LOOK[pg.kind][0], opacity: 0.6 * fade * (1 - k / 7), order: 4 });
    }
  }

  // ---- loot, flying food, splats and sparkles ----
  function drawThings(world, fx, observer, time, dt, cam) {
    for (const item of world.loot) {
      if (!inRange(cam, item.x, item.y)) continue;
      const bob = Math.sin(time * 3 + item.id) * 3, y = 18 + bob;
      putFlat(shadows, item.x, 0.4, item.y, 14, 6);
      const glow = item.kind === 'box' ? null : item.kind === 'armor' ? (item.piece.level > 1 ? LEVEL_TRIM[item.piece.level - 1] : '#ffffff') : QUALITY[item.weapon.tier].color;
      if (glow) sprites.add(dotPic(), item.x, y, item.y - 2, 46, { color: glow, opacity: 0.35 + 0.2 * Math.sin(time * 4 + item.id), order: 1 });
      // food, armor and lunchboxes all turn slowly as 3D models
      const model = item.kind === 'box' ? 'box' : item.kind === 'armor' ? `armor:${item.piece.slot}:${item.piece.level}` : item.weapon.type;
      const g = putFood(model, item.x, y, item.y, item.kind === 'box' ? 9 : item.kind === 'armor' ? 11 : 10);
      if (g) g.rotation.y = time * 1.4 + item.id;
    }
    let nc = 0;
    for (const card of world.cards) { // fallen teammates' lunch cards, turning slowly (your team only)
      if (card.team !== observer?.team || !inRange(cam, card.x, card.y)) continue;
      const g = cardAt(nc++);
      g.position.set(card.x, gy(card.x, card.y) + 6 + Math.sin(time * 3 + card.id) * 3, card.y);
      g.rotation.y = time * 1.5;
      sprites.add(dotPic(), card.x, 16, card.y, 50, { color: '#4aa8ff', opacity: 0.35 + 0.15 * Math.sin(time * 4), order: 1 });
    }
    for (let i = nc; i < cards.length; i++) cards[i].visible = false;
    drawChef3d(world.chef, observer, time, dt);
    for (const s of world.shots) {
      const food = FOODS[s.food];
      if (food.kind === 'lob') {
        const h = Math.sin(Math.PI * Math.min(1, s.travelled / s.maxDist)) * (s.food === 'kernel' ? 30 : 70);
        putFlat(shadows, s.x, 0.4, s.y, s.r, s.r * 0.6);
        const g = putFood(s.food, s.x, 14 + h, s.y, s.r * 1.2);
        if (g) g.rotation.set((SPIN[s.food] || 2) * time, Math.PI / 2 - Math.atan2(s.dy, s.dx), 0);
      } else if (s.food === 'boba' || s.food === 'seeds') {
        const g = putFood(SHOT_MODEL[s.food], s.x, 22, s.y, s.r * 1.1);
        if (g) g.rotation.y = Math.PI / 2 - Math.atan2(s.dy, s.dx);
      } else if (s.food === 'chili') {
        const grow = 1 + s.travelled / 120;
        sprites.add(dotPic(), s.x, 22, s.y, s.r * grow * 2.4, { color: '#ff5a1f', opacity: 0.8, order: 3 });
        sprites.add(dotPic(), s.x, 22, s.y + 1, s.r * grow * 1.2, { color: '#ffd23a', order: 4 });
      } else {
        const g = putFood(s.food, s.x, 22, s.y, s.r * (LONG_FOODS.has(s.food) ? 0.9 : 1.2));
        if (g) { // long foods fly point first; round ones tumble
          g.rotation.y = Math.PI / 2 - Math.atan2(s.dy, s.dx);
          if (!LONG_FOODS.has(s.food)) g.rotation.x = (SPIN[s.food] || 4) * time;
        }
        if (food.kind === 'sticky' && Math.sin(time * (s.fuse < 0.6 ? 40 : 14)) > 0) sprites.add(dotPic(), s.x, 22 + s.r, s.y, 9, { color: '#ff3a2a', order: 4 });
      }
    }
    for (const h of world.hazards) {
      if (h.kind === 'banana') {
        const g = putFood('peel', h.x, 2, h.y, 11 * Math.min(1, h.life));
        if (g) g.rotation.y = h.x * 0.37;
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
      tmpM.compose(tmp.set(p.x, gy(p.x, p.y) + 10 + p.life * 30, p.y), camQ, new THREE.Vector3(size, size, size));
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
      m.position.set(l.x, gy(l.x, l.y) + 22, l.y);
      m.rotation.set(0, -Math.atan2(l.ty - l.y, l.tx - l.x), 0);
      m.scale.set(len, l.width || 8, l.width || 8);
    });
    for (let i = fx.lines.length; i < lines.length; i++) lines[i].visible = false;
    fx.rings.forEach((r, i) => {
      const m = poolMesh(rings, i, ringGeo), k = r.r * (1.2 - r.life / 0.35);
      m.material.color.set(r.color);
      m.material.opacity = r.life / 0.35;
      m.position.set(r.x, gy(r.x, r.y) + 2, r.y);
      m.scale.set(k, 1, k);
    });
    for (let i = fx.rings.length; i < rings.length; i++) rings[i].visible = false;
  }

  // ---- the cameras ----
  /** Third and first person: behind the animal, or at its eyes, looking along cam.yaw. */
  /**
   * How far back the third person camera can sit before a tree trunk or rock gets between it and
   * the animal: it slides in front of the first one along the way.
   */
  let povBack = null;
  function clearBack(world, x, y, dx, dy, back) {
    let best = back;
    for (const o of world.obstacles) {
      const ox = o.x - x, oy = o.y - y, along = ox * -dx + oy * -dy; // distance behind the animal
      if (along <= 0 || along - o.c > best) continue;
      const side = Math.abs(ox * -dy + oy * dx); // distance from the line behind the animal
      if (side < o.c + 12) best = Math.min(best, Math.max(60, along - Math.sqrt(Math.max(0, (o.c + 12) ** 2 - side ** 2)) - 8));
    }
    // walls, and roofed buildings you aren't inside: the camera stops in front of them, never inside
    const inside = roofOver(world, x, y);
    const boxes = [...world.walls.filter((w) => !w.fake), ...(world.buildings || []).filter((b) => b.roofed && b !== inside)];
    for (const r of boxes) {
      const t = rayToBox(x, y, -dx, -dy, r, CAM_PAD);
      if (t < best) best = Math.max(60, t - 4);
    }
    return best;
  }
  const CAM_PAD = 14; // how far the camera keeps from a wall (px)
  /** How far along (dx, dy) from (x, y) a ray meets the box grown by pad; Infinity if it misses or starts inside. */
  function rayToBox(x, y, dx, dy, r, pad) {
    let near = 0, far = Infinity;
    for (const [p, d, lo, hi] of [[x, dx, r.x - pad, r.x + r.w + pad], [y, dy, r.y - pad, r.y + r.h + pad]]) {
      if (Math.abs(d) < 1e-9) {
        if (p < lo || p > hi) return Infinity;
        continue;
      }
      let a = (lo - p) / d, b = (hi - p) / d;
      if (a > b) [a, b] = [b, a];
      near = Math.max(near, a);
      far = Math.min(far, b);
      if (near > far) return Infinity;
    }
    return near > 0 ? near : Infinity;
  }

  function placePovCamera(cam, observer, time, world) {
    const v = VIEWS[cam.view], aspect = cam.width / Math.max(1, cam.height), yaw = cam.yaw ?? observer.angle, pitch = cam.pitch || 0;
    const fx = Math.cos(yaw), fz = Math.sin(yaw), ride = observer.air?.phase === 'ride';
    // riders sit in the basket under the balloon; everyone else is wherever their model is
    const base = gy(observer.x, observer.y), root = fighters.get(observer.id)?.model.root;
    const lift = ride ? DROP.height + 70 - 72 : observer.air ? base + observer.air.z : observer.glide ? Math.max(base, observer.glide.h) : root?.visible ? Math.max(base, root.position.y) : base;
    camera.aspect = aspect;
    camera.fov = aspect < 1 ? v.fov * 1.3 : v.fov; // tall phone screens see a little more
    camera.near = v.near;
    if (cam.view === 'first') {
      const bob = observer.moving && !lift ? Math.sin(time * 13) * v.bob : 0;
      // riding: lean out over the basket's rim (not up inside the balloon) and look a little down at the island
      const out = ride ? 34 : observer.r * 0.45, eyeY = ride ? DROP.height + 4 : lift + observer.r * v.eye + bob;
      const ex = observer.x + fx * out, ez = observer.y + fz * out, tilt = ride ? pitch - 0.4 : pitch;
      camera.position.set(ex + cam.ox * 0.3, eyeY, ez + cam.oy * 0.3);
      camera.lookAt(ex + fx * 100, eyeY + Math.tan(tilt) * 100, ez + fz * 100);
    } else {
      const tx = cam.x, tz = cam.y; // the smoothed follow point, so the camera glides
      const want = ride ? v.back * 2.4 : observer.air ? v.back : clearBack(world, tx, tz, fx, fz, v.back); // pulled back past the balloon
      // slide in quickly when something gets in the way, and back out gently
      povBack = povBack === null ? want : povBack + (want - povBack) * (want < povBack ? 0.35 : 0.06);
      const back = povBack;
      const cx = tx - fx * back + cam.ox, cz = tz - fz * back + cam.oy;
      camera.position.set(cx, Math.max(lift + v.up * (ride ? 1.6 : 1) - pitch * 170, gy(cx, cz) + 30), cz); // never inside a hill behind you
      camera.lookAt(tx + fx * v.ahead, lift + v.lookAt + pitch * 220, tz + fz * v.ahead);
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const high = lift - base; // how far above the ground you are (riding, gliding)
    scene.fog.near = v.fogNear + high;
    scene.fog.far = v.far + high * 1.5;
  }

  // ---- the camera: tilted, following the same point as the 2D camera ----
  function placeCamera(cam, observer, time, world) {
    if (isPov(cam) && observer) return placePovCamera(cam, observer, time, world);
    camera.fov = CAMERA.fov;
    camera.near = 10;
    const viewH = cam.height / cam.zoom, viewW = cam.width / cam.zoom, aspect = cam.width / Math.max(1, cam.height), t = Math.tan((CAMERA.fov * Math.PI) / 360);
    // wide screens: fit the height, as 2D does; tall phones: split the difference, so your animal isn't tiny
    const span = aspect >= 1 ? viewH : Math.sqrt(viewW * viewH);
    // high up in the balloon or gliding down, the camera pulls back to show where you could land
    const air = observer?.air ? 1 + (1.4 * observer.air.z) / DROP.height : 1;
    const dist = (span * CAMERA.fill * Math.sin(CAMERA.pitch) * air) / (2 * t);
    const tx = cam.x + cam.ox, tz = cam.y + cam.oy;
    camera.aspect = aspect;
    // in the air, the camera rises with you so the balloon or your leaf stays in view
    const floating = observer?.glide && !observer.air ? Math.max(0, observer.glide.h - gy(observer.x, observer.y)) * 0.7 : 0; // off a cliff
    const up = (observer?.air ? (observer.air.phase === 'ride' ? DROP.height : observer.air.z) * 0.7 : floating) + gy(cam.x, cam.y);
    camera.position.set(tx, up + dist * Math.sin(CAMERA.pitch), tz + dist * Math.cos(CAMERA.pitch));
    camera.lookAt(tx, up, tz);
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
    // aim at body height above the ground under the pointer: settle onto the hills in a few steps
    aimPlane.constant = -(CAMERA.aimHeight + gy(lastCam?.x ?? 0, lastCam?.y ?? 0));
    let hit = ray.ray.intersectPlane(aimPlane, tmp);
    for (let i = 0; hit && here?.terrain && i < 3; i++) {
      aimPlane.constant = -(CAMERA.aimHeight + gy(hit.x, hit.z));
      hit = ray.ray.intersectPlane(aimPlane, tmp);
    }
    return hit ? { x: hit.x, y: hit.z } : { x: camera.position.x, y: camera.position.z - 5000 };
  }

  const project = (x, y, z) => {
    tmp.set(x, y, z).project(camera);
    return tmp.z > 1 ? null : { x: ((tmp.x + 1) / 2) * width, y: ((1 - tmp.y) / 2) * height };
  };

  // ---- names, health bars and damage numbers, drawn flat on top ----
  /**
   * The compass along the top (third and first person): which way you face, with marks for
   * your team's pings, air deliveries and the next safe circle.
   */
  function drawCompass(c, world, observer, yaw, myTeam) {
    const cx = width / 2, top = layout.compassTop, half = Math.min(COMPASS.width, width * layout.compassWidth) / 2, k = half / (COMPASS.span / 2);
    const at = (bearing) => angleDiff(bearing, yaw) * k;
    c.fillStyle = 'rgba(42,26,20,.55)';
    c.fillRect(cx - half, top - 14, half * 2, 26);
    c.save();
    c.beginPath();
    c.rect(cx - half, top - 30, half * 2, 60);
    c.clip();
    for (let deg = 0; deg < 360; deg += 15) {
      // field angles: east is 0 and south is a quarter turn, so north is -90°
      const bearing = ((deg - 90) * Math.PI) / 180, x = cx + at(bearing);
      if (Math.abs(x - cx) > half) continue;
      const letter = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[deg];
      if (letter) outlinedText(c, letter, x, top + 6, 16, letter === 'N' ? '#ffd23a' : '#fff', 'center');
      else {
        c.fillStyle = 'rgba(255,255,255,.7)';
        c.fillRect(x - 1, top - 6, 2, deg % 45 ? 6 : 10);
      }
    }
    const mark = (x, y, color, label) => {
      const sx = cx + Math.max(-half + 8, Math.min(half - 8, at(Math.atan2(y - observer.y, x - observer.x))));
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(sx, top + 14);
      c.lineTo(sx - 6, top + 22);
      c.lineTo(sx + 6, top + 22);
      c.fill();
      if (label) outlinedText(c, label, sx, top + 36, 11, color, 'center');
    };
    const n = world.ring.next;
    if (distXY(n.x, n.y, observer.x, observer.y) > n.r * 0.6) mark(n.x, n.y, '#ffffff', 'Ring');
    for (const crate of world.airdrops) mark(crate.x, crate.y, '#ffd23a', '');
    for (const pg of world.pings) if (pg.team === myTeam) mark(pg.x, pg.y, PING_LOOK[pg.kind][0], '');
    c.restore();
    c.fillStyle = '#ffd23a';
    c.fillRect(cx - 1, top - 18, 2, 8);
  }

  /** Pings for your team: a marker with what it is and how far, kept on screen. */
  function drawPings(c, world, observer, myTeam) {
    for (const pg of world.pings) {
      if (pg.team !== myTeam) continue;
      const p = project(pg.x, gy(pg.x, pg.y) + 150, pg.y);
      if (!p) continue;
      const [color, label] = PING_LOOK[pg.kind], x = Math.max(30, Math.min(width - 30, p.x)), y = Math.max(layout.compassTop + 56, Math.min(height - 120, p.y));
      c.globalAlpha = Math.min(1, pg.life);
      c.fillStyle = color;
      c.strokeStyle = '#2a1a14';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, y - 9);
      c.lineTo(x + 8, y);
      c.lineTo(x, y + 9);
      c.lineTo(x - 8, y);
      c.closePath();
      c.fill();
      c.stroke();
      const metres = observer ? Math.round(distXY(pg.x, pg.y, observer.x, observer.y) / METRES) : 0;
      outlinedText(c, `${label} · ${metres}m`, x, y - 14, 12, color, 'center');
    }
    c.globalAlpha = 1;
  }

  /** The aim mark for the third and first person views, and a red ring on the helped target. */
  function drawCrosshair(c, cam, observer, world, fx) {
    const yaw = cam.yaw ?? observer.angle, ax = observer.x + Math.cos(yaw) * 320, az = observer.y + Math.sin(yaw) * 320;
    const p = project(ax, CAMERA.aimHeight + gy(ax, az), az);
    const target = world.fighters[cam.assist];
    if (target?.alive) {
      const t = project(target.x, (fighters.get(target.id)?.model.root.position.y || 0) + target.r, target.y);
      if (t) {
        c.strokeStyle = '#ff3a2a';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(t.x, t.y, 16, 0, TAU);
        c.stroke();
      }
    }
    if (!p) return;
    if (fx.hitMark > 0) { // a quick X when your throw lands: white for a hit, orange knocked down, red splatted
      c.strokeStyle = { hit: '#ffffff', down: '#ffa03a', ko: '#ff3a2a' }[fx.hitKind];
      c.lineWidth = fx.hitKind === 'hit' ? 2.5 : 4;
      c.beginPath();
      for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        c.moveTo(p.x + dx * 8, p.y + dy * 8);
        c.lineTo(p.x + dx * 15, p.y + dy * 15);
      }
      c.stroke();
      if (fx.hitKind === 'ko' && options.colorAssist) { // colour-blind shapes: a splat also gets a ring round the X
        c.beginPath();
        c.arc(p.x, p.y, 19, 0, TAU);
        c.stroke();
      }
    }
    c.strokeStyle = '#2a1a14';
    c.lineWidth = 5;
    for (const pass of [0, 1]) {
      c.beginPath();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        c.moveTo(p.x + dx * 5, p.y + dy * 5);
        c.lineTo(p.x + dx * 12, p.y + dy * 12);
      }
      c.stroke();
      c.strokeStyle = '#ffffff';
      c.lineWidth = 2;
    }
  }

  /**
   * Around your animal: red arcs pointing at whoever just hurt you, and an arrow to safety with
   * how far it is when you're outside the ring (white when the next circle is about to close you out).
   * In third and first person straight up the screen is the way you face; from above, it's north.
   */
  function drawGuides(c, world, fx, me, cam) {
    const pov = isPov(cam), yaw = cam.yaw ?? me.angle, size = Math.min(width, height);
    const at = pov ? { x: width / 2, y: height / 2 } : project(me.x, gy(me.x, me.y) + me.r, me.y);
    if (!at) return;
    const screenAngle = (x, y) => { const a = Math.atan2(y - me.y, x - me.x); return pov ? angleDiff(a, yaw) - Math.PI / 2 : a; };
    const near = size * 0.2;
    for (const h of fx.hurtFrom) {
      const a = screenAngle(h.x, h.y);
      c.globalAlpha = Math.min(1, h.life * 1.5);
      c.lineCap = 'round';
      c.strokeStyle = 'rgba(42,26,20,.6)';
      c.lineWidth = 12;
      c.beginPath();
      c.arc(at.x, at.y, near, a - 0.32, a + 0.32);
      c.stroke();
      c.strokeStyle = '#ff3a2a';
      c.lineWidth = 7;
      c.stroke();
      c.lineCap = 'butt';
    }
    c.globalAlpha = 1;
    const { ring } = world, n = ring.next;
    const outside = distXY(me.x, me.y, ring.x, ring.y) > ring.r;
    const soon = ring.shrinking || ring.timer <= RING_WARN * 2;
    const goal = outside ? ring : soon && distXY(me.x, me.y, n.x, n.y) > n.r ? n : null;
    if (!goal || goal.r <= 0) return;
    const a = screenAngle(goal.x, goal.y), far = size * 0.3, color = outside ? '#ff5a3a' : '#ffffff';
    // an arrowhead with a notched back, long enough that its point can't be mistaken
    const dx = Math.cos(a), dy = Math.sin(a), pt = (along, side) => [at.x + dx * along - dy * side, at.y + dy * along + dx * side];
    c.beginPath();
    for (const [x, y] of [pt(far + 34, 0), pt(far - 4, 15), pt(far + 6, 0), pt(far - 4, -15)]) c.lineTo(x, y);
    c.closePath();
    c.fillStyle = color;
    c.fill();
    c.strokeStyle = '#2a1a14';
    c.lineWidth = 2.5;
    c.lineJoin = 'round';
    c.stroke();
    c.lineJoin = 'miter';
    const metres = Math.max(1, Math.round((distXY(me.x, me.y, goal.x, goal.y) - goal.r) / METRES));
    const lx = Math.max(60, Math.min(width - 60, at.x + dx * (far + 62))), ly = Math.max(layout.compassTop + 56, Math.min(height - 120, at.y + dy * (far + 62)));
    outlinedText(c, `${outside ? 'Get to safe zone' : 'Safe zone'} ${metres}m`, lx, ly, 14, color, 'center');
  }

  function drawOverlay(world, fx, viewerId, observer, cam) {
    const pov = isPov(cam) && observer;
    // someone under a roof you aren't under has no label: the roof hides them
    const roofed = (f) => { const b = roofOver(world, f.x, f.y); return b && !(observer && insideBuilding(b, observer.x, observer.y)); };
    const shown = (f) => !(f !== observer && roofed(f)) && (!pov || (inRange(cam, f.x, f.y, -900) && lineOfSight(world, observer.x, observer.y, f.x, f.y)));
    const c = overlay;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    // a freshness bar only on food near you that's going stale: bars all over the field looked like rivals' health
    for (const item of world.loot) {
      if (item.kind !== 'weapon' || distXY(item.x, item.y, observer.x, observer.y) > STALE_NEAR) continue;
      const k = freshness(item.weapon);
      if (k > 0.75) continue;
      const p = project(item.x, gy(item.x, item.y), item.y);
      if (!p || p.x < -20 || p.y < -20 || p.x > width + 20 || p.y > height + 20) continue;
      c.fillStyle = 'rgba(42,26,20,.8)';
      c.fillRect(p.x - 10, p.y + 6, 20, 3);
      c.fillStyle = k > 0.4 ? '#ffd23a' : '#ff5a3a';
      c.fillRect(p.x - 10, p.y + 6, 20 * k, 3);
    }
    const chef = world.chef;
    if (chef.here) {
      const p = project(chef.x, gy(chef.x, chef.y) + CHEF_SIZE * 4.2, chef.y);
      if (p) outlinedText(c, `Chef · ${chef.uses} left`, p.x, p.y, 15, '#fff', 'center');
    }
    for (const f of world.fighters) {
      // only label animals you can really see, so a name over a wall can't give anyone away
      if (!f.alive || f.air?.phase === 'ride' || f.id === viewerId || f === (cam.view === 'first' ? observer : null) || !canSee(observer, f) || !shown(f)) continue;
      const view = fighters.get(f.id), lift = view ? view.model.root.position.y : 0, p = project(f.x, lift + f.r * 2.5, f.y);
      if (!p) continue;
      const mate = f.team === world.fighters[viewerId]?.team;
      outlinedText(c, f.name || f.animal.name, p.x, p.y - 8, 13, mate ? '#9fd6ff' : FOE_NAME, 'center'); // teammates blue, rivals red
      if (mate && options.colorAssist) { // colour-blind shapes: a ▼ over every teammate too
        c.fillStyle = '#9fd6ff';
        c.strokeStyle = '#2a1a14';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(p.x - 7, p.y - 32);
        c.lineTo(p.x + 7, p.y - 32);
        c.lineTo(p.x, p.y - 23);
        c.closePath();
        c.fill();
        c.stroke();
      }
      if (f.downed) { // knocked down: a red tag, and a ring that fills while a teammate revives
        outlinedText(c, 'DOWN', p.x, p.y + 14, 13, '#ff5a3a', 'center');
        if (f.downed.revive > 0) {
          c.strokeStyle = '#7be05a';
          c.lineWidth = 4;
          c.beginPath();
          c.arc(p.x, p.y + 30, 10, -Math.PI / 2, -Math.PI / 2 + (f.downed.revive / REVIVE.time) * TAU);
          c.stroke();
        }
        continue;
      }
      c.fillStyle = '#2a1a14';
      c.fillRect(p.x - 20, p.y - 4, 40, 6);
      const low = f.hp / f.maxHp <= 0.35;
      c.fillStyle = low ? '#ff5a3a' : '#7be05a';
      c.fillRect(p.x - 19, p.y - 3, 38 * Math.max(0, f.hp / f.maxHp), 4);
      if (options.colorAssist) { // notches every quarter and a ! when low, so how much is left reads without the colour
        c.fillStyle = '#2a1a14';
        for (const q of [0.25, 0.5, 0.75]) c.fillRect(p.x - 19 + 38 * q - 0.5, p.y - 3, 1, 4);
        if (low) outlinedText(c, '!', p.x - 27, p.y + 3, 13, '#ff5a3a', 'center');
      }
    }
    for (const f of fx.floats) {
      const p = project(f.x, gy(f.x, f.y) + 40 + (1.1 - f.life) * 40, f.y + 40);
      if (!p) continue;
      c.globalAlpha = Math.min(1, f.life * 2);
      outlinedText(c, f.text, p.x, p.y, f.text.length > 4 ? 16 : 18, f.color, 'center');
    }
    c.globalAlpha = 1;
    const myTeam = world.fighters[viewerId]?.team ?? -1;
    drawPings(c, world, observer, myTeam);
    if (observer?.air) { // dropping in: the places' names over the island, to help pick where to land
      for (const p of world.places || []) {
        const at = project(p.x, gy(p.x, p.y) + 40, p.y);
        if (!at || at.x < 0 || at.y < 0 || at.x > width || at.y > height) continue;
        outlinedText(c, p.name, at.x, at.y, 15, p.kind === 'village' ? '#ffe680' : '#ffffff', 'center');
      }
    }
    if (pov && observer.alive) drawCompass(c, world, observer, cam.yaw ?? observer.angle, myTeam);
    if (pov && observer.id === viewerId && observer.alive && !observer.air) drawCrosshair(c, cam, observer, world, fx);
    if (observer?.id === viewerId && observer.alive && !observer.air) drawGuides(c, world, fx, observer, cam);
  }

  // ---- first person: your body is hidden, but the food in your paws is there as 3D models,
  // held low in front of the camera, bobbing as you walk and swinging when you attack ----
  const VIEW_MODEL = { right: 10, down: 8.5, ahead: 24, size: 2.6, longSize: 3.4 };
  const viewEuler = new THREE.Euler(), viewQ = new THREE.Quaternion();
  function drawViewModel(cam, observer, time) {
    if (cam.view !== 'first' || !observer?.alive || observer.air) return;
    const food = activeWeapon(observer)?.type;
    if (!food) return;
    const bob = observer.moving ? Math.sin(time * 13) * 0.6 : 0, swingK = observer.swing > 0 ? observer.swing / FIGHTER.swingTime : 0;
    const pair = FOODS[food].kind === 'melee' && (isDualWield(observer) || comboOf(observer));
    const hands = [[1, food], ...(pair ? [[-1, observer.slots[1 - observer.active]?.type || food]] : [])];
    for (const [side, type] of hands) {
      const k = side === 1 ? swingK : 0, long = LONG_FOODS.has(type);
      tmp.set(side * VIEW_MODEL.right - k * 6 * side, -VIEW_MODEL.down + bob + k * 3, -VIEW_MODEL.ahead - k * 3).applyQuaternion(camera.quaternion).add(camera.position);
      const g = putFood(type, tmp.x, tmp.y, tmp.z, long ? VIEW_MODEL.longSize : VIEW_MODEL.size, true);
      if (!g) continue;
      // long foods point ahead and a little up, sweeping across as you swing; round ones sit in the paw
      viewEuler.set(long ? 0.2 - k * 0.9 : 0.3, Math.PI + side * (0.18 - k * 1.3), 0);
      g.quaternion.copy(camera.quaternion).multiply(viewQ.setFromEuler(viewEuler));
      kit.setLook(g, observer.hidden ? 'ghost' : 'normal');
    }
  }

  // ---- smooth drawing: a short jump in where an animal is (a melee lunge, being pushed out of a wall
  // or off a cliff's edge) is drawn as a quick glide, not a snap. Far jumps (a burrow, a kitchen, a
  // trick swap from across the field) still snap. The rules never see this: positions are put back
  // straight after drawing.
  const SMOOTH = { rate: 22, max: 240, slack: 6 };
  const drawn = new Map();
  let drawnWorld = null;
  function smoothBegin(world, dt) {
    if (drawnWorld !== world) {
      drawn.clear();
      drawnWorld = world;
    }
    for (const f of world.fighters) {
      let s = drawn.get(f.id);
      if (!s) drawn.set(f.id, (s = { x: f.x, y: f.y, ox: 0, oy: 0 }));
      const jx = f.x - s.x, jy = f.y - s.y, d = Math.hypot(jx, jy);
      const can = Math.hypot(f.vx || 0, f.vy || 0) * dt * 1.5 + SMOOTH.slack; // as far as running or dashing goes in a frame
      if (d > SMOOTH.max || f.air || !f.alive) s.ox = s.oy = 0;
      else if (d > can) {
        const k = 1 - can / d;
        s.ox -= jx * k;
        s.oy -= jy * k;
      }
      const fade = Math.exp(-SMOOTH.rate * dt);
      s.ox *= fade;
      s.oy *= fade;
      [s.x, s.y] = [f.x, f.y];
      f.x += s.ox;
      f.y += s.oy;
    }
  }
  function smoothEnd(world) {
    for (const f of world.fighters) {
      const s = drawn.get(f.id);
      if (s) [f.x, f.y] = [s.x, s.y];
    }
  }

  function drawFrame(world, fx, cam, viewerId, observer, time, dt) {
    placeCamera(cam, observer, time, world);
    sprites.begin();
    foodsBegin();
    shadows.count = particles.count = 0;
    for (const m of Object.values(hazards)) m.count = 0;
    updateStage(world, observer, time, cam);
    drawFighters(world, viewerId, observer, time, dt, cam);
    drawThings(world, fx, observer, time, dt, cam);
    drawViewModel(cam, observer, time);
    drawSky(world, time, cam, world.fighters[viewerId]?.team ?? -1, observer);
    sprites.end();
    foodsEnd();
    [shadows, particles, ...Object.values(hazards)].forEach(finish);
    gl.render(scene, camera);
    drawOverlay(world, fx, viewerId, observer, cam);
  }

  let lastTime = 0;
  return {
    kind: '3d',
    resize(w, h, ratio) {
      readLayout();
      [width, height, dpr] = [w, h, ratio];
      gl.setPixelRatio(ratio);
      gl.setSize(w, h, false);
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    },
    render(world, fx, cam, viewerId, observer, time) {
      const dt = Math.min(0.1, Math.max(0, time - lastTime));
      lastTime = time;
      here = world;
      if (!stage || stage.world !== world) buildStage(world);
      lastCam = cam;
      cam.toWorld = toWorld;
      smoothBegin(world, dt);
      try { drawFrame(world, fx, cam, viewerId, observer, time, dt); } finally { smoothEnd(world); }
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
