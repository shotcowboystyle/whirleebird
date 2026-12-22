import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

interface FatLine {
  line: Line2;
  n: number;
  pts: THREE.Vector3[];
}

/** Copy a line's points into its buffer, in place. */
export function pushLine(L: FatLine) {
  const { data } = L.line.geometry.attributes.instanceStart as THREE.InterleavedBufferAttribute;
  for (let i = 0; i < L.n - 1; i++) {
    const a = L.pts[i];
    const b = L.pts[i + 1];
    data.array.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
  }
  data.needsUpdate = true;
}

/** Hang a line from `a` to `b`; it sags more as the tension drops. */
export function sagLine(L: FatLine, a: THREE.Vector3, b: THREE.Vector3, tension: number) {
  const len = a.distanceTo(b);
  const sag = Math.min(0.35 * len, (0.02 * len) / Math.max(tension, 0.05));
  for (let i = 0; i < L.n; i++) {
    const s = i / (L.n - 1);
    L.pts[i].lerpVectors(a, b, s);
    L.pts[i].y = Math.max(0.03, L.pts[i].y - 4 * sag * s * (1 - s));
  }
  pushLine(L);
}

/** Makes screen-width lines (flying lines and tail). They need the canvas size to keep their width. */
export function createLineFactory(scene: THREE.Scene) {
  const lineMats: LineMaterial[] = [];
  return {
    create(color: number, width: number, n: number): FatLine {
      const geo = new LineGeometry();
      geo.setPositions(new Float32Array(n * 3));
      const mat = new LineMaterial({ color, linewidth: width });
      lineMats.push(mat);
      const line = new Line2(geo, mat);
      line.frustumCulled = false;
      scene.add(line);
      return { line, n, pts: Array.from({ length: n }, () => new THREE.Vector3()) };
    },
    setResolution(w: number, h: number) {
      for (const m of lineMats) {
        m.resolution.set(w, h);
      }
    },
  };
}

export type LineFactory = ReturnType<typeof createLineFactory>;
