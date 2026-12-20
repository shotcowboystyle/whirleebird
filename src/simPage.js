// Standalone simulator page: the meadow from the classic guide, with only the free-play simulator on top.
import './styles.css';
import * as THREE from 'three';
import { createWorld } from './scene/world.js';
import { createSimulator } from './simulator.js';
import { advance } from './sim/physics.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;

let world = null;
try {
  world = createWorld(document.getElementById('scene'), document.getElementById('labels'), { touch, reduced });
} catch {
  // Safe to continue: no WebGL. The no-webgl class shows the plain message in simulator.html instead.
  document.documentElement.classList.add('no-webgl');
}

if (world) {
  const simulator = createSimulator(document.getElementById('simulator'));
  simulator.setActive(true);
  const resize = () => world.setSize(innerWidth, innerHeight);
  addEventListener('resize', resize);
  resize();

  const timer = new THREE.Timer();
  timer.connect(document);
  const acc = { t: 0 };
  world.renderer.setAnimationLoop((time) => {
    timer.update(time);
    const dt = Math.min(timer.getDelta(), 0.1);
    const sim = simulator.sim;
    advance(sim, simulator.input(), dt, acc);
    simulator.hud(dt);
    world.setOverlays({ shell: sim.k.lines === 2 }); // show the wind window whenever a sport kite is up
    world.update(sim, dt, timer.getElapsed(), { follow: true });
    world.render();
  });
}
