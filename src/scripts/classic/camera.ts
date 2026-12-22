import { gsap } from 'gsap';

import type { SceneWorld } from '~/scene/world';

type Point = [number, number, number];

/** Camera position and the point it looks at. */
export type Shot = [Point, Point];

export const SHOTS = {
  hero: [
    [-15, 2.6, -17],
    [2, 19, 26],
  ],
  display: [
    [0.6, 4.2, 3],
    [0, 4, 9],
  ],
  spot: [
    [-240, 190, 26],
    [0, 0, 26],
  ],
  setup: [
    [-7, 3.2, 0.5],
    [0, 0.4, 5.5],
  ],
  steer: [
    [0, 9, -44],
    [0, 14, 12],
  ],
  tangles: [
    [-7, 2.2, -6],
    [0, 9, 18],
  ],
} satisfies Record<string, Shot>;

/** Glide to a shot. Without one, stop any glide so the camera can follow the kite. */
export function moveTo({ view }: SceneWorld, shot: Shot | undefined, reduced: boolean) {
  gsap.killTweensOf([view.pos, view.target]);
  if (!shot) {
    return;
  }
  const [pos, target] = shot;
  const timing = { duration: reduced ? 0 : 1.6, ease: 'power2.inOut' };
  gsap.to(view.pos, { x: pos[0], y: pos[1], z: pos[2], ...timing });
  gsap.to(view.target, { x: target[0], y: target[1], z: target[2], ...timing });
}
