import * as THREE from 'three';

import { byId, prefersReducedMotion } from '~/lib/dom';

import { createWorld } from './world';
import type { SceneWorld } from './world';

/** Set up the meadow behind the page, or return null where WebGL is unavailable. */
export function mountWorld(): SceneWorld | null {
  try {
    return createWorld(byId<HTMLCanvasElement>('scene'), byId('labels'), {
      touch: matchMedia('(pointer: coarse)').matches,
      reduced: prefersReducedMotion(),
    });
  } catch {
    // Safe to continue: no WebGL. The no-webgl class switches to the page's plain fallback content.
    document.documentElement.classList.add('no-webgl');
    return null;
  }
}

/** Call `frame` once per drawn frame with the time since the last one and the total, in seconds. */
export function startLoop(world: SceneWorld, frame: (dt: number, elapsed: number) => void) {
  const timer = new THREE.Timer();
  timer.connect(document);
  world.renderer.setAnimationLoop((time) => {
    timer.update(time);
    frame(Math.min(timer.getDelta(), 0.1), timer.getElapsed());
  });
}
