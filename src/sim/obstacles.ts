import type { World } from '~/data/world';
import type { Vec3 } from '~/lib/vec3';

import type { GroundPoint } from './types';

/** Height of the flyer's hands in metres. */
export const HAND = 1.5;

/** Point on the straight hand→kite line where it crosses depth z, or null if it doesn't. */
function lineAtZ(pos: Vec3, flyer: GroundPoint, z: number) {
  const s = (z - flyer.z) / (pos.z - flyer.z);
  if (!(s > 0 && s <= 1)) {
    return null;
  }
  return { x: flyer.x + s * (pos.x - flyer.x), y: HAND + s * (pos.y - HAND) };
}

/** The kite or its line has come down on an obstacle, or null. */
export function obstacleHit(pos: Vec3, flyer: GroundPoint, world: World): 'tree' | 'power-line' | null {
  for (const tr of world.trees ?? []) {
    if (pos.y < tr.h && Math.hypot(pos.x - tr.x, pos.z - tr.z) < tr.r) {
      return 'tree';
    }
    const c = lineAtZ(pos, flyer, tr.z);
    if (c && c.y < tr.h && Math.abs(c.x - tr.x) < tr.r) {
      return 'tree';
    }
  }
  const pl = world.powerLine;
  if (!pl) {
    return null;
  }
  const c = lineAtZ(pos, flyer, pl.z);
  if (c && c.y < pl.h) {
    return 'power-line';
  }
  return null;
}
