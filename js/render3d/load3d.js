/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Downloads the 3D view only when someone picks it: Three.js (stored in the game, no outside
// sites) and the 3D renderer. Players who stay in 2D never download any of it.

/** Can this device draw 3D? (Three.js needs WebGL 2.) */
export function canUse3d() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext(); // hand the test context straight back
    return Boolean(gl);
  } catch {
    return false;
  }
}

/** Loads the 3D view; resolves to a function that makes a 3D renderer for a canvas. */
export async function load3d() {
  const [THREE, { create3dRenderer }] = await Promise.all([
    import('../../assets/vendor/three/three.module.js'),
    import('./renderer3d.js'),
  ]);
  return (canvas, options) => create3dRenderer(THREE, canvas, options);
}
