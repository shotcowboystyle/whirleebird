import { byId, query } from '~/lib/dom';
import { toMph } from '~/lib/units';
import { mountWorld, startLoop } from '~/scene/mountWorld';

import { createSimulator } from '../simulator/simulator';
import { createWindSound } from './audio';
import { createStory } from './story';

/** Frames slower than this, for this many seconds in total, mean the device needs a lighter scene. */
const SLOW_FRAME = 0.022;
const SLOW_LIMIT = 2;

const world = mountWorld();

if (world) {
  const simulator = createSimulator(byId('simulator'));
  const story = createStory(world, simulator, byId('labels'));
  if (import.meta.env.DEV) {
    Object.assign(window, { __whirleebird: { story, world, simulator } });
  } // debugging hook
  const sound = createWindSound(query(document, '.sound'));

  const resize = () => {
    world.setSize(innerWidth, innerHeight);
    story.relayout();
  };
  addEventListener('resize', resize);
  resize();

  let slow = 0;
  let lowered = false;
  startLoop(world, (dt, elapsed) => {
    story.frame(dt, elapsed);
    world.render();
    sound.follow(toMph(story.sim.w.speed));
    if (lowered) {
      return;
    }
    slow = dt > SLOW_FRAME ? slow + dt : Math.max(0, slow - dt);
    if (slow > SLOW_LIMIT) {
      lowered = true;
      world.lowerQuality();
    }
  });
}
