/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The wandering chef in 3D: a hedgehog with a pale face, a spiky brown back, an apron,
// a tall puffy hat and a cooking pot, built from shape lists like the animals (animals3d.js).
import { SKELETON, HEAD_R, BODY_R, FEET, P, eyes, cheeks, face, spiralPoints, norm, add, onBody } from './animals3d.js';
import { shadeHex } from '../shared/color.js';

export const CHEF_LOOK = { fur: '#7a5236', face: '#f3dcc0', apron: '#ffffff', hat: '#ffffff', pot: '#8c96a0', rim: '#5a646e', nose: '#2b272c' };
const CAP = [0, 0.06, -0.1], CAP_R = 0.78; // the spiky brown cap over the back and top of the head

/** Spikes spread evenly (spiral) over the back of the body and the cap, never on the face. */
function spikes(c) {
  const out = [], color = shadeHex(c.fur, 0.9);
  for (const n of spiralPoints(44)) {
    if (n[2] > 0.15 || n[1] < -0.45) continue;
    out.push(P('body', 'cone', onBody(n, -0.04), [0.09, 0.3], color, { dir: norm(add(n, [0, 0.1, -0.5])), spike: true }));
  }
  for (const n of spiralPoints(30)) {
    if (n[2] > -0.05 || n[1] < -0.3) continue;
    out.push(P('head', 'cone', add(CAP, n, CAP_R * 0.95), [0.08, 0.26], color, { dir: norm(add(n, [0, 0.2, -0.5])), spike: true }));
  }
  return out;
}

/** The chef's shape list: { bones, parts }, in the same units as the animals (1 = its radius). */
export function chefSpec(c = CHEF_LOOK) {
  const mask = { face: 'chef', body: c.face }; // eyes and cheeks sit on the pale face
  const e = eyes(mask);
  const bones = {
    spin: SKELETON.spin, body: SKELETON.body, head: SKELETON.head, footL: SKELETON.footL, footR: SKELETON.footR,
    hand: { parent: 'spin', at: [0.7, -0.2, 0.5] },
    hat: { parent: 'head', at: [0, 0.7, -0.05] },
    pot: { parent: 'spin', at: [0.95, -0.55, 0.35] },
    ...e.bones,
  };
  const paw = { body: c.fur };
  const parts = [
    P('body', 'ball', [0, 0, 0], BODY_R, c.fur, { coat: true, main: true }),
    P('body', 'ball', [0, -0.05, 0.38], [0.56, 0.5, 0.4], c.apron),
    P('body', 'box', [0, 0.32, 0.62], [0.4, 0.05, 0.05], c.apron, { line: false }), // the apron's neck strap
    P('head', 'ball', [0, 0, 0], [HEAD_R, HEAD_R, HEAD_R], c.face, { main: true }),
    P('head', 'ball', CAP, [CAP_R, CAP_R, CAP_R], c.fur, { coat: true }),
    P('head', 'cone', face(0, 0.18, -0.1).at, [0.16, 0.3], c.face, { dir: [0, -0.2, 1] }), // pointy snout
    P('head', 'ball', add(face(0, 0.18, -0.1).at, [0, -0.06, 0.29]), [0.08, 0.06, 0.05], c.nose, { line: false }),
    ...e.parts,
    ...cheeks(mask),
    ...spikes(c),
    ...['footL', 'footR'].flatMap((bone) => FEET.paw(paw).map((p) => ({ ...p, bone }))),
    P('hand', 'ball', [0, 0, 0], [0.16, 0.14, 0.16], shadeHex(c.fur, 0.92), { line: false }),
    // the tall chef's hat: a band and three puffs
    P('hat', 'cyl', [0, 0, 0], [0.44, 0.32], c.hat),
    ...[[-0.22, 0.42, 0.26], [0.22, 0.42, 0.26], [0, 0.5, 0.32]].map(([x, y, r]) => P('hat', 'ball', [x, y, 0], [r, r, r], c.hat)),
    // the pot, with a darker rim and two handles
    P('pot', 'cyl', [0, -0.3, 0], [0.34, 0.5], c.pot),
    P('pot', 'cyl', [0, 0.18, 0], [0.37, 0.07], c.rim),
    ...[-1, 1].map((s) => P('pot', 'arc', [s * 0.38, 0.08, 0], [0.08, 0.025, Math.PI], c.rim, { normal: [0, 0, 1], spin: s < 0 ? Math.PI / 2 : -Math.PI / 2 })),
  ];
  return { bones, parts };
}

/** Where the steam leaves the pot (pot bone coordinates). */
export const STEAM_FROM = [0, 0.3, 0];
