/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The menu's 3D previews: the chosen animal on a little stand, turning, blinking and hopping,
// and a small model of the chosen map's scenic spot. One hidden 3D canvas draws both, then
// copies each picture into its own spot on the menu (so phones only run one 3D context for it).
import { THEMES } from '../world/themes.js';
import { createKit } from './kit3d.js';
import { animalSpec } from './animals3d.js';
import { createRig } from './rig3d.js';
import { dioramaParts } from './stage3d.js';

const SIZE = 320;
const HOP = { every: 4, length: 0.6 }; // a happy little hop now and then

export function createPreview(THREE) {
  const canvas = document.createElement('canvas');
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  gl.setPixelRatio(1);
  gl.setSize(SIZE, SIZE, false);
  const kit = createKit(THREE);
  const lit = (scene) => {
    const sun = new THREE.DirectionalLight('#fff2d2', 1.9);
    sun.position.set(-0.45, 1, 0.55);
    scene.add(new THREE.HemisphereLight('#e8f6ff', '#6b8a3c', 1.6), sun);
    return scene;
  };

  // the animal on its stand
  const animalScene = lit(new THREE.Scene());
  animalScene.add(kit.buildStatic([{ shape: 'cyl', at: [0, -4, 0], size: [38, 4], color: '#86bf4f' }], { outlineWidth: 0.8 }));
  const animalCam = new THREE.PerspectiveCamera(30, 1, 1, 2000);
  animalCam.position.set(0, 42, 160);
  animalCam.lookAt(0, 27, 0);
  const animals = new Map();
  let shown = null;
  function animalView(a) {
    if (!animals.has(a.id)) {
      const spec = animalSpec(a), model = kit.buildModel(spec, { coat: spec.build.coat });
      animalScene.add(model.root);
      animals.set(a.id, { model, rig: createRig(model) });
    }
    return animals.get(a.id);
  }
  const stand = { id: 0, x: 0, y: 0, r: 22, angle: Math.PI / 2, moving: false, motion: null, swing: 0, slots: [{ type: 'roll' }, null], active: 0, eating: false, status: {} };

  // the map model
  const mapScene = lit(new THREE.Scene());
  const mapCam = new THREE.PerspectiveCamera(34, 1, 10, 4000);
  mapCam.position.set(0, 330, 560);
  mapCam.lookAt(0, 40, 0);
  const maps = new Map();
  function mapView(id) {
    if (!maps.has(id)) {
      const parts = dioramaParts(id, THEMES[id]), group = new THREE.Group();
      group.add(kit.buildStatic(parts.solid), kit.buildStatic(parts.canopy));
      mapScene.add(group);
      maps.set(id, group);
    }
    return maps.get(id);
  }

  function copyTo(target) {
    const c = target.getContext('2d');
    c.clearRect(0, 0, target.width, target.height);
    c.drawImage(canvas, 0, 0, target.width, target.height);
  }

  return {
    /** Draws animal a (turning slowly, blinking, hopping now and then) into the target canvas. */
    drawAnimal(target, a, time) {
      const view = animalView(a);
      if (shown !== view) {
        for (const v of animals.values()) v.model.root.visible = v === view;
        shown = view;
      }
      const hop = time % HOP.every;
      stand.angle = Math.PI / 2 - time * 0.7;
      stand.motion = hop < HOP.length ? { kind: 'leap', t: hop / HOP.length } : null;
      view.rig.pose(stand, time, 1 / 60);
      view.model.root.position.y *= 0.25; // a small hop, not a full battle leap
      gl.render(animalScene, animalCam);
      copyTo(target);
    },
    /** Draws the model of map themeId, turning slowly, into the target canvas. */
    drawMap(target, themeId, time) {
      const view = mapView(themeId);
      for (const g of maps.values()) g.visible = g === view;
      view.rotation.y = time * 0.25;
      gl.render(mapScene, mapCam);
      copyTo(target);
    },
    destroy() {
      gl.dispose();
    },
  };
}
