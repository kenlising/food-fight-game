/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Downloads the 3D part of the game after the page shows: Three.js (stored in the game, no
// outside sites), the battle renderer and the menu previews. The menu appears straight away.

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

/** Loads the 3D view: { makeRenderer(canvas, options), makePreview() } for the battle and the menu previews. */
export async function load3d() {
  const [THREE, { create3dRenderer }, { createPreview }] = await Promise.all([
    import('../../assets/vendor/three/three.module.js'),
    import('./renderer3d.js'),
    import('./preview3d.js'),
  ]);
  return { makeRenderer: (canvas, options) => create3dRenderer(THREE, canvas, options), makePreview: () => createPreview(THREE) };
}
