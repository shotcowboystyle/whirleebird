import * as THREE from 'three';

import type { GroundPoint } from '~/sim/types';

import { pushLine } from './lines';
import type { LineFactory } from './lines';

const TAIL_PTS = 14;
const FAR_AWAY = 1e9;

/** The kite's tail: a verlet chain that streams downwind and rests on the grass. */
export function createTail(lines: LineFactory) {
  const tail = lines.create(0xff7a59, 5, TAIL_PTS);
  const { line, pts } = tail;
  const prev = Array.from({ length: TAIL_PTS }, () => new THREE.Vector3());
  const last = new THREE.Vector3(FAR_AWAY, 0, 0);
  const anchor = new THREE.Vector3();
  const link = new THREE.Vector3();

  return {
    /** Lay the chain out afresh on the next update, e.g. after switching kites. */
    reset: () => last.set(FAR_AWAY, 0, 0),

    /** A length of 0 hides the tail. */
    update(dt: number, t: number, wind: GroundPoint, attachedTo: THREE.Object3D, length: number) {
      line.visible = length > 0;
      if (!line.visible) {
        return;
      }
      attachedTo.getWorldPosition(anchor);
      const seg = length / (TAIL_PTS - 1);
      if (anchor.distanceTo(last) > 8) {
        for (let i = 0; i < TAIL_PTS; i++) {
          pts[i].copy(anchor).y -= i * seg;
          prev[i].copy(pts[i]);
        }
      }
      last.copy(anchor);
      pts[0].copy(anchor);
      const step = Math.min(dt, 1 / 30);
      for (let i = 1; i < TAIL_PTS; i++) {
        const p = pts[i];
        const vx = (p.x - prev[i].x) * 0.9;
        const vy = (p.y - prev[i].y) * 0.9;
        const vz = (p.z - prev[i].z) * 0.9;
        prev[i].copy(p);
        const flutter = Math.sin(t * 11 + i * 0.9) * 1.2;
        p.x += vx + (wind.x * 3 + flutter) * step * step;
        p.y += vy + (-7 + Math.cos(t * 9 + i) * 2) * step * step;
        p.z += vz + wind.z * 3 * step * step;
      }
      for (let it = 0; it < 3; it++) {
        for (let i = 1; i < TAIL_PTS; i++) {
          const a = pts[i - 1];
          const b = pts[i];
          link.subVectors(b, a);
          b.copy(a).addScaledVector(link, seg / (link.length() || 1));
          if (b.y < 0.05) {
            b.y = 0.05;
          }
        }
      }
      pushLine(tail);
    },
  };
}
