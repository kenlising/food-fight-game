/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// What the viewer is allowed to see, shared by the 2D and 3D views.
import { VISION } from '../core/config.js';
import { distXY } from '../shared/math.js';
import { hasStatus } from '../fighters/status.js';
import { roleMul } from '../fighters/roles.js';

/** How close a rival must be to spot a hidden animal: closer still if it keeps still (sneaking). */
export const hiddenReach = (observer, f) => (f.still >= VISION.stillTime ? VISION.stillSight : VISION.hiddenSight) * roleMul(observer, 'hiddenSight');

/** Can the observer see this fighter? Hidden animals only show up close by (further for scouts). */
export const canSee = (observer, f) =>
  !f.hidden || f === observer || (observer?.alive && (hasStatus(observer, 'keen') || distXY(f.x, f.y, observer.x, observer.y) < hiddenReach(observer, f) + 30));
