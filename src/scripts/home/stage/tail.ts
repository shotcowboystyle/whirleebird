import * as THREE from 'three';

import { FLOOR } from '../chapters/poses';
import { INK } from '../sails';

const POINTS = 22;
const LENGTH = 1.5;

interface TailUpdate {
  anchor: THREE.Vector3;
  /** Kite scale. */
  scale: number;
  /** The tail only lies down where the floor is drawn. */
  onFloor: boolean;
  wind: number;
  dt: number;
  t: number;
  camera: THREE.Camera;
}

/** Tail: a short verlet chain drawn as a camera-facing ribbon. */
export function createTail(scene: THREE.Scene, reduced: boolean) {
  const pts = Array.from({ length: POINTS }, () => new THREE.Vector3());
  const prev = Array.from({ length: POINTS }, () => new THREE.Vector3());
  let fresh = true;
  const link = new THREE.Vector3();
  const view = new THREE.Vector3();

  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(POINTS * 6), 3);
  geometry.setAttribute('position', position);
  const faces: number[] = [];
  for (let i = 0; i < POINTS - 1; i++) {
    faces.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  }
  geometry.setIndex(faces);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: INK.coral, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  scene.add(mesh);

  /** Hang straight down, with any length left over lying along the floor. */
  function hang(anchor: THREE.Vector3, seg: number, ground: number) {
    for (let i = 0; i < POINTS; i++) {
      pts[i].copy(anchor).y = Math.max(ground, anchor.y - i * seg);
      if (pts[i].y === ground) {
        pts[i].x += (i * seg - (anchor.y - FLOOR)) * 0.9;
      }
      prev[i].copy(pts[i]);
    }
    fresh = false;
  }

  function simulate({ anchor, wind, dt, t }: TailUpdate, seg: number, ground: number) {
    pts[0].copy(anchor);
    const step = Math.min(dt, 1 / 30);
    for (let i = 1; i < POINTS; i++) {
      const p = pts[i];
      link.subVectors(p, prev[i]).multiplyScalar(0.9);
      prev[i].copy(p);
      p.add(link);
      p.x += (0.8 * wind + Math.sin(t * 4 + i * 0.45) * 1.2 * wind) * step * step;
      p.y += -12 * step * step;
      p.z += -3.2 * wind * step * step;
    }
    for (let it = 0; it < 3; it++) {
      for (let i = 1; i < POINTS; i++) {
        link.subVectors(pts[i], pts[i - 1]);
        pts[i].copy(pts[i - 1]).addScaledVector(link, seg / (link.length() || 1));
        if (pts[i].y < ground) {
          pts[i].y = ground;
        }
      }
    }
  }

  function draw(scale: number, camera: THREE.Camera) {
    camera.getWorldDirection(view);
    for (let i = 0; i < POINTS; i++) {
      const p = pts[i];
      const halfWidth = scale * (0.02 - 0.015 * (i / (POINTS - 1)));
      link
        .subVectors(pts[Math.min(i + 1, POINTS - 1)], pts[Math.max(i - 1, 0)])
        .cross(view)
        .setLength(halfWidth);
      position.setXYZ(2 * i, p.x + link.x, p.y + link.y, p.z + link.z);
      position.setXYZ(2 * i + 1, p.x - link.x, p.y - link.y, p.z - link.z);
    }
    position.needsUpdate = true;
  }

  return {
    reset() {
      fresh = true;
    },
    show(on: boolean) {
      mesh.visible = on;
    },
    update(u: TailUpdate) {
      const seg = (LENGTH * u.scale) / (POINTS - 1);
      const ground = u.onFloor ? FLOOR + 0.01 : -Infinity;
      if (fresh || reduced || u.anchor.distanceTo(pts[0]) > 1.2) {
        hang(u.anchor, seg, ground);
      } else {
        simulate(u, seg, ground);
      }
      draw(u.scale, u.camera);
    },
  };
}
