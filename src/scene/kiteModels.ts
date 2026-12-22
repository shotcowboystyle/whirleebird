// Procedural kite meshes. Local frame: +Y = nose, +Z = front (bridle side, faces the flyer), X = right.
// Each build returns { group, anchors } — anchors are Object3Ds for the line, tail and labels.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import type { AnatomyPart } from '~/data/anatomy';
import type { KiteId } from '~/data/kites';

type Point = [number, number, number];
type AnchorName = AnatomyPart | 'towL' | 'towR';
/** Every kite has a tow point, a tail point and a line label; the rest depends on the design. */
type Anchors<T> = Record<'tow' | 'tail' | 'line', T> & Partial<Record<AnchorName, T>>;

export interface KiteModel {
  group: THREE.Group;
  anchors: Anchors<THREE.Object3D>;
}

interface KiteMaterials {
  sail?: THREE.Material;
  spar?: THREE.Material;
  bridle?: THREE.LineBasicMaterial;
}

const SPAR = new THREE.MeshLambertMaterial({ color: 0x2b2f36 });
const BRIDLE = new THREE.LineBasicMaterial({ color: 0x33363d });
const loader = new THREE.TextureLoader();
const base = import.meta.env.BASE_URL;
let use: KiteMaterials = {}; // material overrides for the kite being built (see buildKite)

function sailMaterial(name: KiteId, fallback: number): THREE.Material {
  if (use.sail) {
    return use.sail;
  }
  // Slight emissive glow: sunlit ripstop reads bright even when seen from the shaded side.
  const mat = new THREE.MeshLambertMaterial({
    color: fallback,
    side: THREE.DoubleSide,
    emissive: fallback,
    emissiveIntensity: 0.35,
  });
  loader.load(`${base}assets/sail-${name}.jpg`, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    mat.map = tex;
    mat.emissiveMap = tex;
    mat.color.set(0xffffff);
    mat.emissive.set(0xffffff);
    mat.needsUpdate = true;
  });
  return mat;
}

/** Thin cylinder between two points. */
function rod(a: Point, b: Point, r = 0.012) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), 5, 1);
  g.translate(0, A.distanceTo(B) / 2, 0);
  g.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())
  );
  g.translate(...a);
  return g;
}

/** Symmetric flat sail from its right-half outline, folded along the spine by dihedral k (z = −k|x|). */
function halfSail(right: [number, number][], k: number) {
  const half = (sign: number) => {
    const g = new THREE.ShapeGeometry(new THREE.Shape(right.map(([x, y]) => new THREE.Vector2(sign * x, y))));
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.setZ(i, -k * Math.abs(p.getX(i)));
    }
    return g;
  };
  const g = mergeGeometries([half(1), half(-1)]);
  fitUV(g);
  g.computeVertexNormals();
  return g;
}

function fitUV(g: THREE.BufferGeometry) {
  const { min, max } = new THREE.Box3().setFromBufferAttribute(g.attributes.position as THREE.BufferAttribute);
  const p = g.attributes.position;
  const { uv } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    uv.setXY(i, (p.getX(i) - min.x) / (max.x - min.x), (p.getY(i) - min.y) / (max.y - min.y));
  }
}

function lines(pairs: [Point, Point][]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pairs.flat().flat(), 3));
  return new THREE.LineSegments(g, use.bridle ?? BRIDLE);
}

function assemble(
  sail: THREE.Mesh,
  spars: THREE.BufferGeometry[],
  bridle: THREE.LineSegments | null,
  anchors: Anchors<Point>
): KiteModel {
  const group = new THREE.Group();
  group.add(sail);
  if (spars.length) {
    group.add(new THREE.Mesh(mergeGeometries(spars), use.spar ?? SPAR));
  }
  if (bridle) {
    group.add(bridle);
  }
  const out: Partial<Record<AnchorName, THREE.Object3D>> = {};
  for (const [name, p] of Object.entries(anchors) as [AnchorName, Point][]) {
    const o = new THREE.Object3D();
    o.position.set(...p);
    o.name = name;
    group.add(o);
    out[name] = o;
  }
  return { group, anchors: out as KiteModel['anchors'] };
}

const BUILDERS: Record<KiteId, () => KiteModel> = {
  diamond() {
    const bottom: Point = [0, -0.65, 0];
    const R: Point = [0.45, 0.15, -0.1];
    const tow: Point = [0, -0.02, 0.3];
    const sail = new THREE.Mesh(
      halfSail(
        [
          [0, 0.55],
          [0.45, 0.15],
          [0, -0.65],
        ],
        0.22
      ),
      sailMaterial('diamond', 0xf5c542)
    );
    const spars = [
      rod([0, 0.55, -0.015], [0, -0.65, -0.015]),
      rod([-0.45, 0.15, -0.115], [0, 0.15, -0.03]),
      rod([0, 0.15, -0.03], [0.45, 0.15, -0.115]),
    ];
    const bridle = lines([
      [[0, 0.38, 0], tow],
      [[0, -0.42, 0], tow],
    ]);
    return assemble(sail, spars, bridle, {
      tow,
      tail: bottom,
      line: [0, -0.15, 0.85],
      sail: [0.2, -0.15, -0.05],
      spine: [0, -0.45, 0],
      spreader: [-0.3, 0.15, -0.07],
      bridle: [0, 0.2, 0.15],
      dihedral: R,
    });
  },
  delta() {
    const tow: Point = [0, -0.02, 0.36];
    const sail = new THREE.Mesh(
      halfSail(
        [
          [0, 0.5],
          [0.9, -0.3],
          [0, -0.4],
        ],
        0.18
      ),
      sailMaterial('delta', 0xe8604c)
    );
    const keelGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.25, 0),
      new THREE.Vector3(0, -0.3, 0),
      new THREE.Vector3(...tow),
    ]);
    keelGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 0.9, 0.5, 0.2, 0.5, 0.5], 2));
    keelGeo.computeVertexNormals();
    sail.add(new THREE.Mesh(keelGeo, sail.material));
    const spars = [
      rod([0, 0.5, -0.015], [0, -0.4, -0.015]),
      rod([0, 0.5, -0.01], [0.9, -0.3, -0.17]),
      rod([0, 0.5, -0.01], [-0.9, -0.3, -0.17]),
      rod([-0.5, 0.05, -0.12], [0.5, 0.05, -0.12]),
    ];
    return assemble(sail, spars, null, {
      tow,
      tail: [0, -0.4, 0],
      line: [0, -0.1, 0.9],
      sail: [0.42, -0.12, -0.08],
      spine: [0, -0.32, 0],
      spreader: [-0.45, 0.05, -0.12],
      keel: [0, -0.1, 0.16],
      dihedral: [0.85, -0.28, -0.16],
    });
  },
  sled() {
    const g = new THREE.PlaneGeometry(1, 1, 12, 6);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 2;
      const v = p.getY(i) + 0.5;
      const halfW = 0.36 + 0.16 * v;
      p.setXYZ(i, u * halfW, (v - 0.5) * 1.05, -0.28 * u * u);
    }
    g.computeVertexNormals();
    const sail = new THREE.Mesh(g, sailMaterial('sled', 0x2bb5a5));
    const sparX = 0.5 * (0.36 + 0.16 * 0.5);
    const spars = [
      rod([-sparX, 0.53, -0.08], [-sparX * 0.82, -0.53, -0.07]),
      rod([sparX, 0.53, -0.08], [sparX * 0.82, -0.53, -0.07]),
    ];
    const tow: Point = [0, 0.05, 0.75];
    const bridle = lines([
      [[-0.52, 0.1, -0.27], tow],
      [[0.52, 0.1, -0.27], tow],
    ]);
    return assemble(sail, spars, bridle, {
      tow,
      tail: [0, -0.53, -0.05],
      sail: [0.15, -0.2, -0.02],
      bridle: [0.3, 0.08, 0.3],
      line: [0, 0.05, 1.2],
    });
  },
  box() {
    const cell = (y: number) => {
      const c = new THREE.CylinderGeometry(0.32, 0.32, 0.36, 4, 1, true);
      c.rotateY(Math.PI / 4);
      c.translate(0, y, 0);
      return c;
    };
    const sail = new THREE.Mesh(mergeGeometries([cell(0.36), cell(-0.36)]), sailMaterial('box', 0xd8433f));
    const c = 0.226;
    const spars = [
      [c, c],
      [c, -c],
      [-c, c],
      [-c, -c],
    ].map(([x, z]) => rod([x, 0.56, z], [x, -0.56, z]));
    spars.push(rod([-c, 0.36, c], [c, 0.36, -c]), rod([c, 0.36, c], [-c, 0.36, -c]));
    const tow: Point = [0, 0.1, 0.75];
    const bridle = lines([
      [[0, 0.54, c], tow],
      [[0, 0.18, c], tow],
    ]);
    return assemble(sail, spars, bridle, {
      tow,
      tail: [0, -0.54, 0],
      sail: [0.2, -0.36, 0.2],
      bridle: [0, 0.35, 0.45],
      line: [0, 0.1, 1.2],
    });
  },
  parafoil() {
    const cells = [];
    const N = 7;
    for (let i = 0; i < N; i++) {
      const x = ((i + 0.5) / N - 0.5) * 1.4;
      const b = new THREE.BoxGeometry((1.4 / N) * 0.97, 0.8, 0.12, 1, 1, 1);
      b.scale(1, 1, 1 - 0.3 * Math.abs(x)); // thinner toward the tips
      const { uv } = b.attributes;
      for (let j = 0; j < uv.count; j++) {
        uv.setX(j, (i + uv.getX(j)) / N);
      }
      b.rotateY(-x * 0.35);
      b.translate(x, 0, -0.32 * x * x);
      cells.push(b);
    }
    const sail = new THREE.Mesh(mergeGeometries(cells), sailMaterial('parafoil', 0x7b4fd6));
    const tow: Point = [0, -0.05, 0.95];
    const pairs: [Point, Point][] = [];
    for (let i = 0; i < N; i++) {
      const x = ((i + 0.5) / N - 0.5) * 1.4;
      for (const y of [0.25, -0.15]) {
        pairs.push([[x, y, 0.06 - 0.32 * x * x], tow]);
      }
    }
    return assemble(sail, [], lines(pairs), {
      tow,
      tail: [0, -0.4, 0],
      sail: [0.3, 0.1, 0.07],
      bridle: [0.35, 0.05, 0.5],
      line: [0, -0.05, 1.4],
    });
  },
  sport() {
    const sail = new THREE.Mesh(
      halfSail(
        [
          [0, 0.45],
          [1, -0.33],
          [0.32, -0.24],
          [0, -0.12],
        ],
        0.08
      ),
      sailMaterial('sport', 0xe0338a)
    );
    const spars = [
      rod([0, 0.45, -0.015], [0, -0.12, -0.015]),
      rod([0, 0.45, -0.01], [1, -0.33, -0.09]),
      rod([0, 0.45, -0.01], [-1, -0.33, -0.09]),
      rod([-0.55, -0.05, -0.06], [0.55, -0.05, -0.06]),
      rod([0.32, -0.24, -0.03], [0.4, -0.1, -0.2]),
      rod([-0.32, -0.24, -0.03], [-0.4, -0.1, -0.2]),
    ];
    const tL: Point = [-0.36, 0, 0.32];
    const tR: Point = [0.36, 0, 0.32];
    const bridle = lines([
      [[-0.2, 0.18, 0], tL],
      [[-0.45, -0.12, -0.04], tL],
      [[0.2, 0.18, 0], tR],
      [[0.45, -0.12, -0.04], tR],
    ]);
    return assemble(sail, spars, bridle, {
      tow: [0, 0, 0.32],
      towL: tL,
      towR: tR,
      tail: [0, -0.12, 0],
      sail: [0.5, -0.15, -0.05],
      bridle: [0.3, 0.15, 0.2],
      line: [0, 0, 0.9],
    });
  },
};

export const KITE_VIS_SCALE = 2.4; // kites are drawn larger than life so they read at 50 m

/** opts: { sail, spar, bridle } replace the default materials (no photo texture is loaded); scale replaces the world-scale boost. */
export function buildKite(
  id: KiteId,
  size: number,
  { scale = KITE_VIS_SCALE, ...materials }: KiteMaterials & { scale?: number } = {}
): KiteModel {
  use = materials;
  const kite = BUILDERS[id]();
  use = {};
  kite.group.scale.setScalar(size * scale);
  kite.group.name = id;
  return kite;
}
