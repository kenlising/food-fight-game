/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The 2D renderer. The 3D renderer will offer the same three functions
// (resize, render, destroy), so the game can switch between them freely.
import { THEMES } from '../world/themes.js';
import { createScene2d } from './scene.js';

export function create2dRenderer(canvas) {
  const c = canvas.getContext('2d');
  const scene = createScene2d(c);
  let dpr = 1;
  return {
    kind: '2d',
    resize(width, height, ratio) {
      dpr = ratio;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    },
    render(world, fx, cam, viewerId, observer, time) {
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = THEMES[world.theme].outside;
      c.fillRect(0, 0, cam.width, cam.height);
      const z = cam.zoom;
      c.setTransform(dpr * z, 0, 0, dpr * z, dpr * (cam.width / 2 - (cam.x + cam.ox) * z), dpr * (cam.height / 2 - (cam.y + cam.oy) * z));
      scene.draw(world, fx, cam, viewerId, observer, time);
    },
    destroy() {},
  };
}
