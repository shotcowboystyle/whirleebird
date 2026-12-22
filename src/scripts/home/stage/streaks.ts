import * as THREE from 'three';

import { clamp } from '~/lib/math';

const COUNT = 20;

/** Evenly scattered, but the same on every visit: -0.5 to 0.5. */
const scatter = (i: number, prime: number) => ((i * prime) % 100) / 100 - 0.5;

/** Wind streaks: short hairlines drifting downwind (−Z). */
export function createStreaks(scene: THREE.Scene) {
  const streaks = Array.from({ length: COUNT }, (_, i) => ({
    x: scatter(i, 7919) * 5.4,
    y: scatter(i, 104729) * 3.2,
    z: scatter(i, 1299709) * 9,
    len: 0.35 + ((i * 31) % 10) / 22,
  }));
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(COUNT * 6), 3);
  geometry.setAttribute('position', position);
  const material = new THREE.LineBasicMaterial({ color: 0x58717a, transparent: true, opacity: 0.3 });
  const mesh = new THREE.LineSegments(geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);

  return {
    show(on: boolean) {
      mesh.visible = on;
    },
    update(mph: number, dt: number) {
      const speed = 0.5 + mph * 0.32;
      material.opacity = clamp(0.08 + mph / 45, 0.08, 0.5);
      for (const [i, p] of streaks.entries()) {
        p.z -= speed * dt;
        if (p.z < -4.5) {
          p.z += 9;
        }
        position.setXYZ(2 * i, p.x, p.y, p.z);
        position.setXYZ(2 * i + 1, p.x, p.y, p.z - p.len * (0.5 + mph / 18));
      }
      position.needsUpdate = true;
    },
  };
}
