/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The camera: what part of the field is on screen,
// how zoomed in, and screen shake.
import { MAP_SIZE } from '../core/config.js';
import { clamp, rnd } from '../shared/math.js';
import { options } from '../shared/options.js';

export const createCamera = () => ({ x: MAP_SIZE / 2, y: MAP_SIZE / 2, zoom: 1, width: 800, height: 600, shake: 0, ox: 0, oy: 0 });

/** Zooms out on small screens so phones still see enough of the fight. */
export function resizeCamera(cam, width, height) {
  cam.width = width;
  cam.height = height;
  cam.zoom = clamp(Math.min(width, height) / 760, 0.5, 1.05);
}

/** Who to follow: you, else a teammate still standing, else whoever got you, else any survivor. */
export function cameraTarget(world, viewerId) {
  const me = world.fighters[viewerId];
  if (me?.alive) return me;
  const mate = me && world.fighters.find((f) => f.alive && f.team === me.team);
  if (mate) return mate;
  const killer = me && world.fighters[me.koBy];
  if (killer?.alive) return killer;
  return world.fighters.find((f) => f.alive) || world.fighters[0];
}

export function updateCamera(cam, target, dt) {
  const k = Math.min(1, dt * 6);
  cam.x += (target.x - cam.x) * k;
  cam.y += (target.y - cam.y) * k;
  cam.shake = Math.max(0, cam.shake - dt * 30);
  const shake = options.shake ? cam.shake : 0; // screen shake can be turned off in Settings
  cam.ox = rnd(-shake, shake);
  cam.oy = rnd(-shake, shake);
}

export function viewRect(cam, pad = 0) {
  const w = cam.width / cam.zoom, h = cam.height / cam.zoom;
  return { x: cam.x - w / 2 - pad, y: cam.y - h / 2 - pad, w: w + pad * 2, h: h + pad * 2 };
}

export const isVisible = (view, x, y, r) => x + r > view.x && x - r < view.x + view.w && y + r > view.y && y - r < view.y + view.h;

/** The field point under a screen point. The 3D view sets cam.toWorld, since its camera is tilted. */
export const screenToWorld = (cam, sx, sy) =>
  cam.toWorld ? cam.toWorld(sx, sy) : { x: cam.x + (sx - cam.width / 2) / cam.zoom, y: cam.y + (sy - cam.height / 2) / cam.zoom };
