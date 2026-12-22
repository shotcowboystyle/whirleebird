import * as THREE from 'three';

import { byId, query } from '~/lib/dom';

import { FLOOR } from '../chapters/poses';
import type { Pose } from '../chapters/poses';

export interface Size {
  w: number;
  h: number;
}
/** Projects a stage position to pixels, in place. */
export type ToScreen = (p: THREE.Vector3) => THREE.Vector3;

/** The page elements behind the kite: warm glow, floor line and shadow. */
export function createBackdrop(toScreen: ToScreen) {
  const floor = byId('floor');
  const shadow = byId('shadow');
  const sun = query(document, '.sun');
  let glow: { x: number; y: number } | null = null;

  function placeGlow({ x, y, z }: Required<Pose>, size: Size, dt: number) {
    // The glow trails the kite, so it never sits on empty stage.
    const kite = toScreen(new THREE.Vector3(x, y, z));
    if (!glow || !dt) {
      glow = { x: kite.x, y: kite.y };
    } else {
      const step = Math.min(1, 2.5 * dt);
      glow.x += (kite.x - glow.x) * step;
      glow.y += (kite.y - glow.y) * step;
    }
    sun.style.transform = `translate(${(glow.x - size.w / 2).toFixed(1)}px, ${(glow.y - size.h * 0.47).toFixed(1)}px) translate(-50%, -50%)`;
  }

  function placeFloor({ x, y, z, k }: Required<Pose>) {
    const floorY = toScreen(new THREE.Vector3(0, FLOOR, 0)).y;
    floor.style.transform = `translate(-50%, ${floorY.toFixed(1)}px)`;
    const a = toScreen(new THREE.Vector3(x, FLOOR, z));
    const b = toScreen(new THREE.Vector3(x + 0.85 * k, FLOOR, z));
    const near = 1 / (1 + Math.max(0, y - FLOOR - 0.12) * 1.3);
    shadow.style.width = `${(2 * Math.hypot(b.x - a.x, b.y - a.y)).toFixed(1)}px`;
    shadow.style.transform = `translate(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px) translate(-50%, -50%) scale(${(0.5 + 0.5 * near).toFixed(3)})`;
    shadow.style.opacity = (0.2 + 0.8 * near).toFixed(3);
  }

  return {
    showFloor(on: boolean) {
      floor.classList.toggle('on', on);
    },
    update(pose: Required<Pose>, size: Size, hasFloor: boolean, dt: number) {
      placeGlow(pose, size, dt);
      if (hasFloor) {
        placeFloor(pose);
      } else {
        shadow.style.opacity = '0';
      }
    },
  };
}
