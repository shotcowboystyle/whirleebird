import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

import { SPOTS, WORLD } from '~/data/world';

function createTag(text: string, className = 'tag') {
  const el = document.createElement('div');
  el.className = className;
  el.textContent = text;
  return new CSS2DObject(el);
}

/** A clickable label in the scene. The page script listens for its data attributes. */
export function createLabelButton(text: string, className: string, data: Record<string, string>) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = className;
  Object.assign(el.dataset, data);
  el.textContent = text;
  return new CSS2DObject(el);
}

/** Wind-window shell: power zone (red) in the centre, edges (green) left, right and overhead. */
export function createWindWindow(scene: THREE.Scene) {
  const g = new THREE.SphereGeometry(1, 48, 20, 0, Math.PI, 0, Math.PI / 2);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 4);
  const c = new THREE.Color();
  const edge = new THREE.Color(0x3ecf8e);
  const mid = new THREE.Color(0xffd23f);
  const power = new THREE.Color(0xff4d4d);
  for (let i = 0; i < p.count; i++) {
    const a = p.getZ(i); // cos(angle from window centre)
    if (a < 0.5) {
      c.copy(edge).lerp(mid, a / 0.5);
    } else {
      c.copy(mid).lerp(power, (a - 0.5) / 0.5);
    }
    col.set([c.r, c.g, c.b, 0.1 + 0.2 * a], i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const group = new THREE.Group();
  group.add(
    new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })
    )
  );
  group.add(
    new THREE.LineSegments(
      new THREE.WireframeGeometry(new THREE.SphereGeometry(1, 16, 6, 0, Math.PI, 0, Math.PI / 2)),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18 })
    )
  );
  const addTag = (text: string, x: number, y: number, z: number) => {
    const tag = createTag(text);
    tag.position.set(x, y, z);
    group.add(tag);
  };
  addTag('Power zone', 0, 0.25, 0.95);
  addTag('Edge', 0.97, 0.2, 0.05);
  addTag('Edge', -0.97, 0.2, 0.05);
  addTag('Overhead (edge)', 0, 0.99, 0.1);
  group.visible = false;
  scene.add(group);
  return group;
}

/** Turbulence zone behind the tree line (up to 7× tree height downwind, ~2× high). */
export function createTurbulenceZone(scene: THREE.Scene) {
  const tl = WORLD.treeLine;
  const w = tl.x1 - tl.x0;
  const box = new THREE.BoxGeometry(w, 2 * tl.h, 7 * tl.h).translate((tl.x0 + tl.x1) / 2, tl.h, tl.z + 3.5 * tl.h);
  const group = new THREE.Group();
  group.add(
    new THREE.Mesh(
      box,
      new THREE.MeshBasicMaterial({ color: 0xff8c42, transparent: true, opacity: 0.12, depthWrite: false })
    )
  );
  group.add(new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ color: 0xff8c42 })));
  const o = createTag('Turbulence: up to 7× tree height downwind', 'tag tag-warn');
  o.position.set(0, 2 * tl.h + 4, tl.z + 3.5 * tl.h);
  group.add(o);
  group.visible = false;
  scene.add(group);
  return group;
}

/** Spots A–D for "pick your spot". */
export function createSpots(scene: THREE.Scene) {
  const group = new THREE.Group();
  for (const s of SPOTS) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.2, 3, 32).rotateX(-Math.PI / 2).translate(s.x, 0.06, s.z),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
    );
    const o = createLabelButton(s.id, 'label spot', { spot: s.id });
    o.position.set(s.x, 4, s.z);
    group.add(ring, o);
  }
  group.visible = false;
  scene.add(group);
  return group;
}
