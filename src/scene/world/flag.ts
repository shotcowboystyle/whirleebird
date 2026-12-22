import * as THREE from 'three';

import { toMph } from '~/lib/units';
import type { Sim } from '~/sim/types';
import { windAt } from '~/sim/wind';

import { lambert } from './materials';

/** A flag on a pole beside the flyer: "If a flag stands out straight… you're in the zone." */
export function createFlag(scene: THREE.Scene) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 4.4, 6).translate(4, 2.2, 8), lambert(0xdddddd));
  const geo = new THREE.PlaneGeometry(1.4, 0.85, 14, 6).translate(0.7, -0.425, 0);
  const basePos = [...geo.attributes.position.array];
  const cloth = new THREE.Mesh(geo, lambert(0xf7c948, { side: THREE.DoubleSide }));
  const yaw = new THREE.Group();
  const droop = new THREE.Group();
  yaw.position.set(4, 4.35, 8);
  droop.add(cloth);
  yaw.add(droop);
  scene.add(pole, yaw);

  const update = (t: number, sim: Sim) => {
    const w = windAt(sim.t, { x: 4, y: 4.3, z: 8 }, sim.wind, sim.world);
    const out = Math.min(1, toMph(w.speed) / 14);
    yaw.rotation.y = -Math.PI / 2 + w.dir;
    droop.rotation.z = -(Math.PI / 2) * (1 - out) * 0.95;
    const pos = geo.attributes.position;
    const speed = 4 + toMph(w.speed) * 0.6;
    for (let i = 0; i < pos.count; i++) {
      const x = basePos[i * 3];
      pos.setZ(i, Math.sin(x * 4.5 - t * speed) * 0.09 * x * (0.3 + out));
    }
    pos.needsUpdate = true;
  };

  return { update };
}
