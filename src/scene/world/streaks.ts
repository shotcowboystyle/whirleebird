import * as THREE from 'three';

import type { Vec3 } from '~/lib/vec3';
import type { Sim } from '~/sim/types';
import { windAt } from '~/sim/wind';

interface Streak extends Vec3 {
  seed: number;
}

/** Streaks live in a box this far around the focus point. */
const REGION = { x: 90, y: 70, z: 90 };

/** Wind streaks: short lines carried by the same wind the kite feels. */
export function createStreaks(
  scene: THREE.Scene,
  rand: () => number,
  { touch, reduced }: { touch: boolean; reduced: boolean }
) {
  const max = touch ? 300 : 900;
  let count = reduced ? max / 2 : max;
  const positions = new Float32Array(max * 6);
  const colors = new Float32Array(max * 8);
  const streaks: Streak[] = Array.from({ length: max }, () => ({ x: 0, y: 0, z: 0, seed: rand() * 100 }));
  for (let i = 0; i < max; i++) {
    colors.set([1, 1, 1, 0.45, 1, 1, 1, 0], i * 8);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  const mesh = new THREE.LineSegments(
    geo,
    new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
  );
  mesh.frustumCulled = false;
  scene.add(mesh);
  let seeded = false;

  function respawn(p: Streak, focus: Vec3, anywhere: boolean) {
    p.x = focus.x + (rand() * 2 - 1) * REGION.x;
    p.y = 1 + rand() * REGION.y;
    p.z = anywhere ? focus.z + (rand() * 2 - 1) * REGION.z : focus.z - REGION.z;
  }

  const outside = (p: Streak, focus: Vec3) =>
    Math.abs(p.x - focus.x) > REGION.x ||
    p.z - focus.z > REGION.z ||
    p.z - focus.z < -REGION.z - 5 ||
    p.y < 0.5 ||
    p.y > REGION.y + 5;

  return {
    halve() {
      count = Math.floor(count / 2);
    },

    update(dt: number, sim: Sim, focus: Vec3) {
      if (!seeded) {
        for (const p of streaks) {
          respawn(p, focus, true);
        }
        seeded = true;
      }
      for (let i = 0; i < count; i++) {
        const p = streaks[i];
        const w = windAt(sim.t, p, sim.wind, sim.world);
        let vx = w.speed * Math.sin(w.dir) * 1.4;
        let vy = 0;
        const vz = w.speed * Math.cos(w.dir) * 1.4;
        if (w.I > 0) {
          vy = w.I * w.speed * 2.2 * Math.sin(sim.t * 2.1 + p.seed);
          vx += w.I * w.speed * 2 * Math.cos(sim.t * 1.7 + p.seed * 1.3);
        }
        p.x += vx * dt;
        p.y += vy * dt;
        p.z += vz * dt;
        if (outside(p, focus)) {
          respawn(p, focus, false);
        }
        const k = 0.22;
        positions.set([p.x, p.y, p.z, p.x - vx * k, p.y - vy * k, p.z - vz * k], i * 6);
      }
      geo.setDrawRange(0, count * 2);
      geo.attributes.position.needsUpdate = true;
    },
  };
}
