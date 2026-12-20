import './styles.css';
import * as THREE from 'three';
import { createWorld } from './scene/world.js';
import { createSimulator } from './simulator.js';
import { createStory } from './story.js';
import { toMph } from './data.js';

const canvas = document.getElementById('scene');
const labelLayer = document.getElementById('labels');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;

let world = null;
try {
  world = createWorld(canvas, labelLayer, { touch, reduced });
} catch {
  // Safe to continue: no WebGL. The no-webgl class switches the page to a plain, fully readable article.
  document.documentElement.classList.add('no-webgl');
}

if (world) {
  const simulator = createSimulator(document.getElementById('simulator'));
  const story = createStory(world, simulator, { reduced, labelLayer });
  if (import.meta.env.DEV) window.__whirleebird = { story, world, simulator }; // dev-only debugging hook

  const resize = () => {
    world.setSize(innerWidth, innerHeight);
    story.relayout();
  };
  addEventListener('resize', resize);
  resize();

  // Ambient wind, off by default (autoplay rules); loudness follows the wind at the kite.
  const audio = new Audio(`${import.meta.env.BASE_URL}assets/wind-loop.mp3`);
  audio.loop = true;
  audio.volume = 0;
  const soundBtn = document.querySelector('.sound');
  soundBtn.addEventListener('click', () => {
    const on = soundBtn.getAttribute('aria-pressed') !== 'true';
    soundBtn.setAttribute('aria-pressed', String(on));
    if (on) audio.play().catch(() => soundBtn.setAttribute('aria-pressed', 'false')); // Safe: playback refused, button shows off.
    else audio.pause();
  });

  const timer = new THREE.Timer();
  timer.connect(document);
  let slow = 0;
  let lowered = false;
  world.renderer.setAnimationLoop((time) => {
    timer.update(time);
    const dt = Math.min(timer.getDelta(), 0.1);
    story.frame(dt, timer.getElapsed());
    world.render();
    if (!audio.paused) {
      const m = toMph(story.sim.w.speed);
      audio.volume = Math.min(1, 0.12 + m / 28);
      audio.playbackRate = 0.85 + Math.min(m, 30) / 80;
    }
    // One-time quality drop if frames average over ~22 ms for 2 s.
    if (!lowered) {
      slow = dt > 0.022 ? slow + dt : Math.max(0, slow - dt);
      if (slow > 2) (lowered = true), world.lowerQuality();
    }
  });
}
