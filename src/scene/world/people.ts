import * as THREE from 'three';

import { context2d } from '~/lib/dom';
import type { GroundPoint } from '~/sim/types';

import { lambert } from './materials';

/** Soft round shadows instead of shadow maps. */
export function createBlobShadows(scene: THREE.Scene) {
  const blobTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = context2d(c);
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grd.addColorStop(0, 'rgba(0,0,0,0.55)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  return (size: number) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })
    );
    scene.add(m);
    return m;
  };
}

type BlobShadows = ReturnType<typeof createBlobShadows>;

export function createPerson(scene: THREE.Scene, blob: BlobShadows, shirt: number) {
  const group = new THREE.Group();
  const skin = lambert(0xe2ad86);
  const pants = lambert(0x2f3a56);
  const top = lambert(shirt);
  const parts: [THREE.BufferGeometry, THREE.Material][] = [
    [new THREE.CylinderGeometry(0.09, 0.08, 0.86, 6).translate(-0.11, 0.43, 0), pants],
    [new THREE.CylinderGeometry(0.09, 0.08, 0.86, 6).translate(0.11, 0.43, 0), pants],
    [new THREE.CylinderGeometry(0.21, 0.17, 0.64, 8).translate(0, 1.18, 0), top],
    [new THREE.SphereGeometry(0.13, 10, 8).translate(0, 1.66, 0), skin],
    [new THREE.CylinderGeometry(0.15, 0.15, 0.06, 10).translate(0, 1.76, 0.02), top],
  ];
  for (const [g, m] of parts) {
    group.add(new THREE.Mesh(g, m));
  }
  const arm = (x: number) => {
    const pivot = new THREE.Object3D();
    pivot.position.set(x, 1.44, 0.02);
    pivot.add(
      new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.58, 6).rotateX(Math.PI / 2).translate(0, 0, 0.29), top)
    );
    pivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5).translate(0, 0, 0.6), skin));
    group.add(pivot);
    return pivot;
  };
  const armL = arm(0.24);
  const armR = arm(-0.24);
  scene.add(group);
  return { group, armL, armR, shadow: blob(1.2) };
}

type Person = ReturnType<typeof createPerson>;

/** Stand someone at `at`, facing and reaching toward `target`. */
export function aimPerson(person: Person, at: GroundPoint, target: THREE.Vector3) {
  person.group.position.set(at.x, 0, at.z);
  person.group.rotation.y = Math.atan2(target.x - at.x, target.z - at.z);
  person.group.updateMatrixWorld();
  person.armL.lookAt(target);
  person.armR.lookAt(target);
  person.shadow.position.set(at.x, 0.04, at.z);
}

/** World position of the hand at the end of an arm. */
export const handPosition = (arm: THREE.Object3D) => arm.localToWorld(new THREE.Vector3(0, 0, 0.6));
