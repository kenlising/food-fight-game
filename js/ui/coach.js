/*! Food Fight © 2026 kenlising. All rights reserved. Copying, reuse or redistribution of this code, art or design without written permission is not allowed. */
// First-match tips: one short line at a time, each moving on when you've done it (or after a
// while): where to land, grabbing food, attacking, eating to heal, and the ring. Once you've seen
// them all they switch themselves off (Settings can turn them back on). Plain text only.
import { START_FOOD } from '../items/foods.js';
import { byId } from '../shared/dom.js';
import { options, setOption, keyOf } from '../shared/options.js';

const HURT = 0.75; // the eating tip waits until you're below this much health
/**
 * Each step: when it may show (optional), its words (touch: on a touch screen; pov: third or
 * first person), and when it's done. `t` is how long the step has been running.
 */
export const STEPS = [
  { id: 'land', when: (me) => Boolean(me.air),
    text: () => 'Tip: buildings always have food inside. Land near one!',
    done: (me) => !me.air },
  { id: 'loot',
    text: ({ touch }) => `You start with dinner rolls. Walk over better food to pick it up${touch ? '' : ` (${keyOf('grab')} swaps when both slots are full)`}.`,
    done: (me, seen, t) => me.slots.some((w) => w && w.type !== START_FOOD) || t > 30 },
  { id: 'attack',
    text: ({ touch, pov }) => (touch ? (pov ? 'Hold the attack button to attack. Drag the right side to look around.' : 'Drag the right side of the screen to aim and attack.')
      : pov ? 'Click the game, then aim with the mouse and click to attack.' : 'Aim with the mouse and click to attack.'),
    done: (me, seen, t) => seen.attack || t > 40 },
  { id: 'eat', when: (me) => me.hp < me.maxHp * HURT,
    text: ({ touch }) => `Hurt? ${touch ? 'Tap Eat' : `Press ${keyOf('eat')}`} to eat the food in your paw and heal. Better out of a fight!`,
    done: (me, seen, t) => seen.eat || t > 60 },
  { id: 'ring', text: () => 'The ants march in from the edge. Stay inside the ring: if you see the arrow, follow it to safety.',
    done: (me, seen, t) => t > 9 },
];

export function createCoach(controls) {
  const box = byId('coach'), text = byId('coachText');
  let step = 0, since = 0, seen = {}, on = false, shown = '';
  const show = (words) => {
    if (words === shown) return;
    shown = words;
    text.textContent = words;
    box.hidden = !words;
  };
  byId('coachSkip').addEventListener('click', () => {
    setOption('tips', false);
    stop();
  });
  function stop() {
    on = false;
    show('');
  }
  return {
    /** A new match: tips run if they're switched on. */
    start(world) {
      on = options.tips;
      [step, since, seen] = [0, world.time, {}];
      show('');
    },
    stop,
    /** events: this frame's match events, to notice your first attack and your first bite. */
    update(world, me, events, pov) {
      if (!on || !me) return;
      if (!options.tips) return stop();
      for (const e of events) {
        if (e.id !== me.id) continue;
        if (e.type === 'throw' || e.type === 'swing') seen.attack = true;
        if (e.type === 'eat') seen.eat = true;
      }
      const s = STEPS[step];
      if (!s) {
        setOption('tips', false); // seen them all
        return stop();
      }
      if (!me.alive) return show('');
      if (s.when && !s.when(me)) {
        if (s.id === 'land' && !me.air) [step, since] = [step + 1, world.time]; // already down
        else if (s.id === 'eat' && world.time - since > 60) [step, since] = [step + 1, world.time]; // never got hurt
        return show('');
      }
      if (s.done(me, seen, world.time - since)) {
        [step, since] = [step + 1, world.time];
        return show('');
      }
      show(s.text({ touch: controls.touchMode, pov }));
    },
    get running() { return on; },
  };
}
