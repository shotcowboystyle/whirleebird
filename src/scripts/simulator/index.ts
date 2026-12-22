// Standalone simulator page: the meadow from the classic guide, with only the free-play simulator on top.
import { byId } from '~/lib/dom';
import { mountWorld, startLoop } from '~/scene/mountWorld';

import { createSimulator } from './simulator';

const world = mountWorld();

if (world) {
  const simulator = createSimulator(byId('simulator'));
  simulator.setActive(true);
  const resize = () => world.setSize(innerWidth, innerHeight);
  addEventListener('resize', resize);
  resize();

  startLoop(world, (dt, elapsed) => {
    simulator.frame(world, dt, elapsed);
    world.render();
  });
}
