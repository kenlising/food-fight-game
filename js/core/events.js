/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// The game rules never draw or play sounds. They post events ("hit at x,y")
// into world.events; the screen, speakers and network read them afterwards.
export const emit = (world, type, data = {}) => world.events.push({ type, ...data });

/** Hands over every event since the last call and starts a fresh list. */
export function drainEvents(world) {
  const events = world.events;
  world.events = [];
  return events;
}
