import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { WORLD } from '~/data/world';
import { TAU } from '~/lib/math';
import { toMph } from '~/lib/units';
import type { Sim } from '~/sim/types';

import { lambert } from './materials';

interface Tree {
  x: number;
  z: number;
  h: number;
  r: number;
  /** Ground height, for trees out on the hills. */
  y?: number;
}

const hill = (x: number, z: number) => {
  const r = Math.hypot(x, z);
  return r > 320 ? (r - 320) * 0.05 * (0.6 + 0.4 * Math.sin(x * 0.006) * Math.cos(z * 0.005)) : 0;
};

/** Ground with a little colour variation and rolling hills past the field. */
export function addGround(scene: THREE.Scene) {
  const g = new THREE.PlaneGeometry(2600, 2600, 130, 130).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    p.setY(i, hill(x, z));
    const n = Math.sin(x * 0.05) * Math.cos(z * 0.043) + Math.sin(x * 0.013 + z * 0.021);
    c.setHSL(0.24 + n * 0.012, 0.5, 0.4 + n * 0.03 + (Math.hypot(x, z) < 140 ? 0.035 : 0));
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, lambert(0xffffff, { vertexColors: true })));
}

/** The upwind tree line, the two "kite-eating" trees, and a scattered horizon. */
export function addTrees(scene: THREE.Scene, rand: () => number) {
  const trees: Tree[] = [];
  const tl = WORLD.treeLine;
  for (let x = tl.x0; x <= tl.x1; x += 5 + rand() * 4) {
    trees.push({ x, z: tl.z - rand() * 10 + 4, h: tl.h * (0.8 + rand() * 0.35), r: 3 + rand() * 1.8 });
  }
  for (const t of WORLD.trees) {
    trees.push({ ...t });
  }
  const nearCount = trees.length;
  for (let i = 0; i < 220; i++) {
    const a = rand() * TAU;
    const r = 240 + rand() * 520;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.abs(z - WORLD.road.z) < 20 || (z > -150 && Math.abs(x) < 200 && z < 230)) {
      continue;
    }
    trees.push({ x, z, h: 8 + rand() * 9, r: 3 + rand() * 3, y: hill(x, z) });
  }
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 1, 6).translate(0, 0.5, 0);
  const canopyGeo = new THREE.IcosahedronGeometry(1, 1);
  const trunks = new THREE.InstancedMesh(trunkGeo, lambert(0x6b4a2f), trees.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, lambert(0xffffff, { flatShading: true }), trees.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v3 = new THREE.Vector3();
  const s3 = new THREE.Vector3();
  const treeColor = new THREE.Color();
  for (const [i, t] of trees.entries()) {
    const y = t.y ?? 0;
    trunks.setMatrixAt(i, m4.compose(v3.set(t.x, y, t.z), q.identity(), s3.set(1, t.h * 0.42, 1)));
    canopies.setMatrixAt(i, m4.compose(v3.set(t.x, y + t.h * 0.6, t.z), q.identity(), s3.set(t.r, t.h * 0.45, t.r)));
    canopies.setColorAt(i, treeColor.setHSL(0.27 + rand() * 0.06, 0.45, 0.28 + rand() * 0.08));
  }
  scene.add(trunks, canopies);

  /** Lean and sway the nearby trees with the wind. */
  const sway = (t: number, sim: Sim) => {
    const lean = Math.min(toMph(sim.wind.mean) / 40, 0.6) * 0.12;
    for (let i = 0; i < nearCount; i++) {
      const tr = trees[i];
      const a = lean + Math.sin(t * 1.6 + i) * lean * 0.5;
      q.setFromAxisAngle(v3.set(1, 0, 0), a);
      canopies.setMatrixAt(
        i,
        m4.compose(v3.set(tr.x, tr.h * 0.6, tr.z + a * tr.h * 0.3), q, s3.set(tr.r, tr.h * 0.45, tr.r))
      );
    }
    canopies.instanceMatrix.needsUpdate = true;
  };

  return { sway };
}

/** The power line across the far side of the field, and the road beside it. */
export function addPowerLineAndRoad(scene: THREE.Scene) {
  const pl = WORLD.powerLine;
  const poles = [];
  const wire: number[] = [];
  for (let x = -240; x <= 240; x += 40) {
    poles.push(
      new THREE.CylinderGeometry(0.16, 0.22, pl.h + 0.6, 6).translate(x, (pl.h + 0.6) / 2, pl.z),
      new THREE.BoxGeometry(0.16, 0.14, 2.6).translate(x, pl.h + 0.1, pl.z)
    );
    if (x === 240) {
      continue;
    }
    for (const dz of [-1.1, 0, 1.1]) {
      for (let s = 0; s < 8; s++) {
        const y = (u: number) => pl.h + 0.2 - 0.9 * 4 * u * (1 - u);
        wire.push(x + s * 5, y(s / 8), pl.z + dz, x + (s + 1) * 5, y((s + 1) / 8), pl.z + dz);
      }
    }
  }
  scene.add(new THREE.Mesh(mergeGeometries(poles), lambert(0x7a6450)));
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x222222 })));
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 7).rotateX(-Math.PI / 2).translate(0, 0.03, WORLD.road.z),
    lambert(0x55585e)
  );
  const dashes = [];
  for (let x = -700; x < 700; x += 9) {
    dashes.push(new THREE.PlaneGeometry(4, 0.18).rotateX(-Math.PI / 2).translate(x, 0.05, WORLD.road.z));
  }
  scene.add(road, new THREE.Mesh(mergeGeometries(dashes), lambert(0xf2d35b)));
}
