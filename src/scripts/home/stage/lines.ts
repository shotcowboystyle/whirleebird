import * as THREE from 'three';

import { clamp, lerp } from '~/lib/math';
import type { KiteModel } from '~/scene/kiteModels';

import { FLOOR } from '../chapters/poses';
import type { Pose } from '../chapters/poses';
import type { Chapter } from '../chapters/types';
import { INK } from '../sails';

const POINTS = 28;
/** The flyer stands far below and in front of the stage, so lines run off its edge. */
const FLYER = { y: -7, z: 6 };
const HAND_SPREAD = 0.32;

const ink = new THREE.Color(INK.indigo);
const at = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());

interface Twist {
  angle: number;
  /** Half the distance between the lines at the kite. */
  r0: number;
  /** Shared centre line, from kite to hands. */
  c0: THREE.Vector3;
  c1: THREE.Vector3;
  side: number;
}

function write(
  line: THREE.Line,
  a: THREE.Vector3,
  b: THREE.Vector3,
  { fade = true, twist }: { fade?: boolean; twist?: Twist } = {}
) {
  const { position, color } = line.geometry.attributes as Record<string, THREE.BufferAttribute>;
  const p = new THREE.Vector3();
  const centre = new THREE.Vector3();
  for (let i = 0; i < POINTS; i++) {
    const s = i / (POINTS - 1);
    p.lerpVectors(a, b, s);
    if (twist) {
      // Wind the pair around their shared centre line; the turn count fades to zero at the hands.
      const angle = twist.angle * (1 - s);
      const r = lerp(twist.r0, HAND_SPREAD, s) * twist.side;
      centre.lerpVectors(twist.c0, twist.c1, s);
      centre.x += r * Math.cos(angle);
      centre.y += r * Math.sin(angle);
      p.lerp(centre, Math.min(1, s * 6));
    }
    position.setXYZ(i, p.x, p.y, p.z);
    // Dissolve the line before it reaches the stage edge.
    color.setXYZW(i, ink.r, ink.g, ink.b, fade ? clamp(1 - (s - 0.02) / 0.12, 0, 1) : 1);
  }
  position.needsUpdate = true;
  color.needsUpdate = true;
}

/** Flying lines: the second is only used by the dual-line and tangle chapters. */
export function createFlyingLines(scene: THREE.Scene, holder: THREE.Object3D) {
  const material = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75 });
  const create = () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(POINTS * 3), 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(POINTS * 4), 4)); // alpha per vertex
    const line = new THREE.Line(geometry, material);
    line.frustumCulled = false;
    scene.add(line);
    return line;
  };
  const left = create();
  const right = create();

  function updateSingle({ anchors }: KiteModel, mode: Chapter['line'], pose: Required<Pose>) {
    let end = new THREE.Vector3(0.5, FLYER.y, FLYER.z);
    if (mode === 'stub') {
      end = at(anchors.line);
    } else if (mode === 'floor') {
      end.set(pose.x + 2.4, FLOOR + 0.01, pose.z + 1.6);
    }
    write(left, at(anchors.tow), end, { fade: mode === 'fly' });
  }

  function updatePair({ anchors }: KiteModel, twisted: boolean, pose: Required<Pose>) {
    // Kites with a single tow point still get two lines here, one to each side of it.
    const start = (anchor: THREE.Object3D | undefined, side: number) =>
      anchor
        ? at(anchor)
        : at(anchors.tow).add(new THREE.Vector3(side * 0.28, 0, 0).applyQuaternion(holder.quaternion));
    const a = [start(anchors.towL, -1), start(anchors.towR, 1)];
    const b = [-1, 1].map((side) => new THREE.Vector3(side * HAND_SPREAD, FLYER.y, FLYER.z));
    const c0 = a[0].clone().add(a[1]).multiplyScalar(0.5);
    const c1 = b[0].clone().add(b[1]).multiplyScalar(0.5);
    const r0 = a[0].distanceTo(a[1]) / 2;
    for (const [i, line] of [left, right].entries()) {
      write(line, a[i], b[i], { twist: twisted ? { angle: pose.rz, r0, c0, c1, side: i ? 1 : -1 } : undefined });
    }
  }

  return {
    update(kite: KiteModel, mode: Chapter['line'], pose: Required<Pose>) {
      const pair = mode === 'dual' || mode === 'twist';
      right.visible = pair;
      if (pair) {
        updatePair(kite, mode === 'twist', pose);
      } else {
        updateSingle(kite, mode, pose);
      }
    },
  };
}
