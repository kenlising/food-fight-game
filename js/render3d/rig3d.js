/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// Poses a 3D animal each frame by copying its 2D state (where it is, where it faces, how high
// it leaps, its squash, its swing) and adds life on top: blinking, a walking waddle, a wagging
// tail, flapping wings and swaying ears. The rules never see any of this.
import { angleDiff } from '../shared/math.js';
import { FOODS } from '../items/foods.js';
import { activeWeapon } from '../items/inventory.js';
import { leapHeight, isRolling } from '../fighters/skills.js';

export const LEAP_HEIGHT = 60; // the same lift the 2D view draws
const HOLD = { melee: 0.7, ranged: 0.55 }; // how far to the side the held food sits (radians)

/** Same timing as the 2D view: a quick blink about every 3.3 seconds, offset per animal. */
export const isBlinking = (id, time) => (time + id * 1.37) % 3.3 < 0.12;

/** The squash the 2D view draws (1 = normal, below 1 = squashed flat). */
export function squashOf(f, time) {
  if (isRolling(f)) return 0.7 + 0.1 * Math.sin(time * 40);
  if (f.eating) return 1 + 0.08 * Math.sin(time * 30);
  return 1 + 0.025 * Math.sin(time * 3 + f.id);
}

/** Model facing for a 2D aim angle: the model looks down +z, the field's y is the 3D z. */
export const facingFor = (angle) => Math.PI / 2 - angle;

export function createRig(model) {
  const b = model.bones, state = { facing: null, roll: 0 };
  const rest = {};
  for (const name of ['footL', 'footR']) rest[name] = b[name]?.position.y ?? 0;

  /** Moves the model to match fighter f. Returns how high it is lifted (for shadows and effects). */
  function pose(f, time, dt) {
    const lift = leapHeight(f) * LEAP_HEIGHT, moving = f.moving && !f.motion, phase = time * 12 + f.id;
    const walk = moving ? Math.abs(Math.sin(phase)) * 3 : 0;
    b.root.position.set(f.x, lift + walk, f.y);

    const target = facingFor(f.angle);
    state.facing = state.facing === null ? target : state.facing + angleDiff(target, state.facing) * Math.min(1, dt * 14);
    b.root.rotation.y = state.facing;

    const s = squashOf(f, time), side = f.r / Math.sqrt(s);
    b.root.scale.set(side, f.r * s, side);

    // rolling (horn charge, wallow): tuck into a ball and tumble forward
    if (isRolling(f)) state.roll += dt * 14;
    else state.roll = 0;
    b.spin.rotation.x = state.roll;
    b.spin.rotation.z = moving ? Math.sin(phase) * 0.06 : 0;
    b.head.rotation.x = Math.sin(time * 2 + f.id) * 0.03 - (lift ? 0.15 : 0);

    for (const [name, k] of [['footL', 1], ['footR', -1]]) {
      if (!b[name]) continue;
      b[name].position.y = rest[name] + (moving ? Math.max(0, Math.sin(phase) * k) * 0.14 : 0) + (lift ? 0.1 : 0);
    }
    if (b.tail) b.tail.rotation.y = Math.sin(time * (moving ? 10 : 4) + f.id) * (moving ? 0.45 : 0.25);
    const flap = lift ? 0.9 + Math.sin(time * 30) * 0.6 : 0.12 + Math.sin(time * 3 + f.id) * 0.06;
    if (b.wingL) b.wingL.rotation.z = -flap;
    if (b.wingR) b.wingR.rotation.z = flap;
    model.sway.forEach(({ node, amp }, i) => {
      node.rotation.z = Math.sin(time * 3 + i * 1.7 + f.id) * amp * (moving ? 1.6 : 1);
      node.rotation.x = Math.sin(time * 2.3 + i) * amp * 0.5;
    });

    const blink = isBlinking(f.id, time) ? 0.12 : 1;
    if (b.eyeL) b.eyeL.scale.y = blink;
    if (b.eyeR) b.eyeR.scale.y = blink;

    // the held food: melee foods swing across the front like the 2D view, others are held out
    const food = activeWeapon(f)?.type, melee = FOODS[food]?.kind === 'melee';
    const offset = melee ? (f.swing > 0 ? (f.swing / 0.25 - 0.5) * 2.4 : HOLD.melee) : HOLD.ranged;
    b.arm.rotation.y = -offset;
    return { lift, offset, melee, food };
  }

  return { pose, state };
}
