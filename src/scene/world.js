// The meadow: renderer, camera, landscape, flyer, kite, lines, tail, wind streaks and teaching overlays.
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildKite, KITE_VIS_SCALE } from './kiteModels.js';
import { ANATOMY, KITES, SPOTS, WORLD, toMph } from '../data.js';
import { mulberry32, windAt } from '../sim/physics.js';

const UP = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;
const base = import.meta.env.BASE_URL;
const lambert = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra });
const hill = (x, z) => {
  const r = Math.hypot(x, z);
  return r > 320 ? (r - 320) * 0.05 * (0.6 + 0.4 * Math.sin(x * 0.006) * Math.cos(z * 0.005)) : 0;
};

export function createWorld(canvas, labelLayer, { touch = false, reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2));
  const labels = new CSS2DRenderer({ element: labelLayer });

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9cc8ec);
  scene.fog = new THREE.Fog(0xe6ecd4, 160, 820);
  new THREE.TextureLoader().load(`${base}assets/sky.jpg`, (t) => {
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
    scene.background = t;
  });
  const camera = new THREE.PerspectiveCamera(48, 1, 0.3, 2500);
  camera.position.set(-8, 3, -12);

  scene.add(new THREE.HemisphereLight(0xdcefff, 0xa9bf7a, 2.4));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
  sun.position.set(-60, 120, -40);
  scene.add(sun);

  // Ground with a little colour variation and rolling hills past the field.
  {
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

  // Trees: the upwind tree line, the two "kite-eating" trees, and a scattered horizon.
  const rand = mulberry32(11);
  const trees = [];
  const tl = WORLD.treeLine;
  for (let x = tl.x0; x <= tl.x1; x += 5 + rand() * 4) trees.push({ x, z: tl.z - rand() * 10 + 4, h: tl.h * (0.8 + rand() * 0.35), r: 3 + rand() * 1.8 });
  for (const t of WORLD.trees) trees.push({ ...t });
  const nearCount = trees.length;
  for (let i = 0; i < 220; i++) {
    const a = rand() * TAU;
    const r = 240 + rand() * 520;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.abs(z - WORLD.road.z) < 20 || (z > -150 && Math.abs(x) < 200 && z < 230)) continue;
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
  trees.forEach((t, i) => {
    const y = t.y ?? 0;
    trunks.setMatrixAt(i, m4.compose(v3.set(t.x, y, t.z), q.identity(), s3.set(1, t.h * 0.42, 1)));
    canopies.setMatrixAt(i, m4.compose(v3.set(t.x, y + t.h * 0.6, t.z), q.identity(), s3.set(t.r, t.h * 0.45, t.r)));
    canopies.setColorAt(i, treeColor.setHSL(0.27 + rand() * 0.06, 0.45, 0.28 + rand() * 0.08));
  });
  scene.add(trunks, canopies);

  // Power line across the far side of the field, and the road beside it.
  {
    const pl = WORLD.powerLine;
    const poles = [];
    const wire = [];
    for (let x = -240; x <= 240; x += 40) {
      poles.push(new THREE.CylinderGeometry(0.16, 0.22, pl.h + 0.6, 6).translate(x, (pl.h + 0.6) / 2, pl.z));
      poles.push(new THREE.BoxGeometry(0.16, 0.14, 2.6).translate(x, pl.h + 0.1, pl.z));
      if (x === 240) continue;
      for (const dz of [-1.1, 0, 1.1]) {
        for (let s = 0; s < 8; s++) {
          const y = (u) => pl.h + 0.2 - 0.9 * 4 * u * (1 - u);
          wire.push(x + s * 5, y(s / 8), pl.z + dz, x + (s + 1) * 5, y((s + 1) / 8), pl.z + dz);
        }
      }
    }
    scene.add(new THREE.Mesh(mergeGeometries(poles), lambert(0x7a6450)));
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
    scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x222222 })));
    const road = new THREE.Mesh(new THREE.PlaneGeometry(1400, 7).rotateX(-Math.PI / 2).translate(0, 0.03, WORLD.road.z), lambert(0x55585e));
    const dashes = [];
    for (let x = -700; x < 700; x += 9) dashes.push(new THREE.PlaneGeometry(4, 0.18).rotateX(-Math.PI / 2).translate(x, 0.05, WORLD.road.z));
    scene.add(road, new THREE.Mesh(mergeGeometries(dashes), lambert(0xf2d35b)));
  }

  // Blob shadows instead of shadow maps.
  const blobTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grd.addColorStop(0, 'rgba(0,0,0,0.55)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const blob = (size) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
    scene.add(m);
    return m;
  };

  // People.
  function makePerson(shirt) {
    const group = new THREE.Group();
    const skin = lambert(0xe2ad86);
    const pants = lambert(0x2f3a56);
    const top = lambert(shirt);
    const parts = [
      [new THREE.CylinderGeometry(0.09, 0.08, 0.86, 6).translate(-0.11, 0.43, 0), pants],
      [new THREE.CylinderGeometry(0.09, 0.08, 0.86, 6).translate(0.11, 0.43, 0), pants],
      [new THREE.CylinderGeometry(0.21, 0.17, 0.64, 8).translate(0, 1.18, 0), top],
      [new THREE.SphereGeometry(0.13, 10, 8).translate(0, 1.66, 0), skin],
      [new THREE.CylinderGeometry(0.15, 0.15, 0.06, 10).translate(0, 1.76, 0.02), top],
    ];
    for (const [g, m] of parts) group.add(new THREE.Mesh(g, m));
    const arm = (x) => {
      const pivot = new THREE.Object3D();
      pivot.position.set(x, 1.44, 0.02);
      pivot.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.58, 6).rotateX(Math.PI / 2).translate(0, 0, 0.29), top));
      pivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5).translate(0, 0, 0.6), skin));
      group.add(pivot);
      return pivot;
    };
    const armL = arm(0.24);
    const armR = arm(-0.24);
    scene.add(group);
    return { group, armL, armR, shadow: blob(1.2) };
  }
  const flyer = makePerson(0xef6f4c);
  const helper = makePerson(0x2a9d8f);
  helper.group.visible = helper.shadow.visible = false;

  // Flag on a pole beside the flyer — "If a flag stands out straight… you're in the zone."
  const flag = (() => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 4.4, 6).translate(4, 2.2, 8), lambert(0xdddddd));
    const geo = new THREE.PlaneGeometry(1.4, 0.85, 14, 6).translate(0.7, -0.425, 0);
    const basePos = geo.attributes.position.array.slice();
    const cloth = new THREE.Mesh(geo, lambert(0xf7c948, { side: THREE.DoubleSide }));
    const yaw = new THREE.Group();
    const droop = new THREE.Group();
    yaw.position.set(4, 4.35, 8);
    droop.add(cloth);
    yaw.add(droop);
    scene.add(pole, yaw);
    return { yaw, droop, geo, basePos };
  })();

  // Fat lines (flying lines + tail) updated in place each frame.
  const lineMats = [];
  function fatLine(color, width, n) {
    const geo = new LineGeometry();
    geo.setPositions(new Float32Array(n * 3));
    const mat = new LineMaterial({ color, linewidth: width });
    lineMats.push(mat);
    const line = new Line2(geo, mat);
    line.frustumCulled = false;
    scene.add(line);
    return { line, n, pts: Array.from({ length: n }, () => new THREE.Vector3()) };
  }
  function pushLine(L) {
    const arr = L.line.geometry.attributes.instanceStart.data.array;
    for (let i = 0; i < L.n - 1; i++) {
      const a = L.pts[i];
      const b = L.pts[i + 1];
      arr.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
    }
    L.line.geometry.attributes.instanceStart.data.needsUpdate = true;
  }
  const LINE_PTS = 24;
  const lineA = fatLine(0x2b2b33, 1.4, LINE_PTS);
  const lineB = fatLine(0x2b2b33, 1.4, LINE_PTS);
  const TAIL_PTS = 14;
  const tail = { ...fatLine(0xff7a59, 5, TAIL_PTS), prev: Array.from({ length: TAIL_PTS }, () => new THREE.Vector3()), last: new THREE.Vector3(1e9, 0, 0) };

  // Kites (built lazily, cached) with CSS2D anatomy labels.
  const kites = {};
  let kite = null;
  let labelsOn = false;
  function getKite(id) {
    if (kites[id]) return kites[id];
    const k = buildKite(id, KITES[id].size);
    k.labels = [];
    for (const [name, anchor] of Object.entries(k.anchors)) {
      if (!ANATOMY[name]) continue;
      const el = document.createElement('button');
      el.className = 'label';
      el.type = 'button';
      el.dataset.part = name;
      el.textContent = ANATOMY[name][0];
      const obj = new CSS2DObject(el);
      obj.visible = false;
      anchor.add(obj);
      k.labels.push(obj);
    }
    k.group.visible = false;
    scene.add(k.group);
    kites[id] = k;
    return k;
  }
  const kiteShadow = blob(3);

  // Wind streaks.
  const streakMax = touch ? 300 : 900;
  let streakCount = reduced ? streakMax / 2 : streakMax;
  const sPos = new Float32Array(streakMax * 6);
  const sCol = new Float32Array(streakMax * 8);
  const parts = Array.from({ length: streakMax }, () => ({ x: 0, y: 0, z: 0, seed: rand() * 100 }));
  for (let i = 0; i < streakMax; i++) sCol.set([1, 1, 1, 0.45, 1, 1, 1, 0], i * 8);
  const streakGeo = new THREE.BufferGeometry();
  streakGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  streakGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 4));
  const streaks = new THREE.LineSegments(streakGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
  streaks.frustumCulled = false;
  scene.add(streaks);
  const REGION = { x: 90, y: 70, z: 90 };
  let streaksSeeded = false;
  function respawn(p, focus, anywhere) {
    p.x = focus.x + (rand() * 2 - 1) * REGION.x;
    p.y = 1 + rand() * REGION.y;
    p.z = anywhere ? focus.z + (rand() * 2 - 1) * REGION.z : focus.z - REGION.z;
  }

  // Wind-window shell: power zone (red) in the centre, edges (green) left, right and overhead.
  const shell = (() => {
    const g = new THREE.SphereGeometry(1, 48, 20, 0, Math.PI, 0, Math.PI / 2);
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 4);
    const c = new THREE.Color();
    const edge = new THREE.Color(0x3ecf8e);
    const mid = new THREE.Color(0xffd23f);
    const power = new THREE.Color(0xff4d4d);
    for (let i = 0; i < p.count; i++) {
      const a = p.getZ(i); // cos(angle from window centre)
      if (a < 0.5) c.copy(edge).lerp(mid, a / 0.5);
      else c.copy(mid).lerp(power, (a - 0.5) / 0.5);
      col.set([c.r, c.g, c.b, 0.1 + 0.2 * a], i * 4);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 4));
    const group = new THREE.Group();
    group.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })));
    group.add(new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(1, 16, 6, 0, Math.PI, 0, Math.PI / 2)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18 })));
    const tag = (text, pos) => {
      const el = document.createElement('div');
      el.className = 'tag';
      el.textContent = text;
      const o = new CSS2DObject(el);
      o.position.set(...pos);
      group.add(o);
    };
    tag('Power zone', [0, 0.25, 0.95]);
    tag('Edge', [0.97, 0.2, 0.05]);
    tag('Edge', [-0.97, 0.2, 0.05]);
    tag('Overhead (edge)', [0, 0.99, 0.1]);
    group.visible = false;
    scene.add(group);
    return group;
  })();

  // Turbulence zone behind the tree line (up to 7× tree height downwind, ~2× high).
  const zone = (() => {
    const w = tl.x1 - tl.x0;
    const box = new THREE.BoxGeometry(w, 2 * tl.h, 7 * tl.h).translate((tl.x0 + tl.x1) / 2, tl.h, tl.z + 3.5 * tl.h);
    const group = new THREE.Group();
    group.add(new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: 0xff8c42, transparent: true, opacity: 0.12, depthWrite: false })));
    group.add(new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ color: 0xff8c42 })));
    const el = document.createElement('div');
    el.className = 'tag tag-warn';
    el.textContent = 'Turbulence: up to 7× tree height downwind';
    const o = new CSS2DObject(el);
    o.position.set(0, 2 * tl.h + 4, tl.z + 3.5 * tl.h);
    group.add(o);
    group.visible = false;
    scene.add(group);
    return group;
  })();

  // Spots A–D for "pick your spot".
  const spots = new THREE.Group();
  for (const s of SPOTS) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 3, 32).rotateX(-Math.PI / 2).translate(s.x, 0.06, s.z), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'label spot';
    el.dataset.spot = s.id;
    el.textContent = s.id;
    const o = new CSS2DObject(el);
    o.position.set(s.x, 4, s.z);
    spots.add(ring, o);
  }
  spots.visible = false;
  scene.add(spots);

  // ---------- per-frame state ----------
  const view = { pos: new THREE.Vector3(-8, 3, -12), target: new THREE.Vector3(0, 8, 20) };
  const frame = { x: 0, y: 0 };
  let size = { w: 1, h: 1 };
  let follow = false;
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const mx = new THREE.Matrix4();
  const xA = new THREE.Vector3();
  const yA = new THREE.Vector3();
  const zA = new THREE.Vector3();
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();

  function setSize(w, h) {
    size = { w, h };
    renderer.setSize(w, h, false);
    labels.setSize(w, h);
    camera.aspect = w / h;
    applyFrame();
    for (const m of lineMats) m.resolution.set(w, h);
  }
  function applyFrame() {
    const { w, h } = size;
    if (frame.x || frame.y) camera.setViewOffset(w, h, -frame.x * w, -frame.y * h, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  /** Orient the kite: front (+z) toward `face`, nose (+y) toward `up`, then extra local pitch/roll. */
  function orient(obj, face, up, pitch = 0, roll = 0) {
    zA.copy(face).normalize();
    yA.copy(up).addScaledVector(zA, -up.dot(zA)).normalize();
    xA.crossVectors(yA, zA);
    mx.makeBasis(xA, yA, zA);
    obj.quaternion.setFromRotationMatrix(mx);
    if (pitch) obj.quaternion.multiply(qa.setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitch));
    if (roll) obj.quaternion.multiply(qb.setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
  }

  function aimPerson(person, at, from, target) {
    person.group.position.set(at.x, 0, at.z);
    person.group.rotation.y = Math.atan2(target.x - at.x, target.z - at.z);
    person.group.updateMatrixWorld();
    person.armL.lookAt(target);
    person.armR.lookAt(target);
    person.shadow.position.set(at.x, 0.04, at.z);
  }
  const handPos = (arm, out) => arm.localToWorld(out.set(0, 0, 0.6));

  function sagLine(L, a, b, tension) {
    const len = a.distanceTo(b);
    const sag = Math.min(0.35 * len, (0.02 * len) / Math.max(tension, 0.05));
    for (let i = 0; i < L.n; i++) {
      const s = i / (L.n - 1);
      L.pts[i].lerpVectors(a, b, s);
      L.pts[i].y = Math.max(0.03, L.pts[i].y - 4 * sag * s * (1 - s));
    }
    pushLine(L);
  }

  function updateTail(dt, t, wind, show) {
    tail.line.visible = show.on;
    if (!show.on) return;
    const anchor = kite.anchors.tail.getWorldPosition(tmp);
    const seg = show.length / (TAIL_PTS - 1);
    if (anchor.distanceTo(tail.last) > 8) {
      for (let i = 0; i < TAIL_PTS; i++) {
        tail.pts[i].copy(anchor).y -= i * seg;
        tail.prev[i].copy(tail.pts[i]);
      }
    }
    tail.last.copy(anchor);
    tail.pts[0].copy(anchor);
    const step = Math.min(dt, 1 / 30);
    for (let i = 1; i < TAIL_PTS; i++) {
      const p = tail.pts[i];
      const vx = (p.x - tail.prev[i].x) * 0.9;
      const vy = (p.y - tail.prev[i].y) * 0.9;
      const vz = (p.z - tail.prev[i].z) * 0.9;
      tail.prev[i].copy(p);
      const flutter = Math.sin(t * 11 + i * 0.9) * 1.2;
      p.x += vx + (wind.x * 3 + flutter) * step * step;
      p.y += vy + (-7 + Math.cos(t * 9 + i) * 2) * step * step;
      p.z += vz + wind.z * 3 * step * step;
    }
    for (let it = 0; it < 3; it++) {
      for (let i = 1; i < TAIL_PTS; i++) {
        const a = tail.pts[i - 1];
        const b = tail.pts[i];
        tmp2.subVectors(b, a);
        const d = tmp2.length() || 1;
        b.copy(a).addScaledVector(tmp2, seg / d);
        if (b.y < 0.05) b.y = 0.05;
      }
    }
    pushLine(tail);
  }

  function updateStreaks(dt, sim, focus) {
    if (!streaksSeeded) {
      for (const p of parts) respawn(p, focus, true);
      streaksSeeded = true;
    }
    for (let i = 0; i < streakCount; i++) {
      const p = parts[i];
      const w = windAt(sim.t, p, sim.wind, sim.world);
      let vx = w.speed * Math.sin(w.dir) * 1.4;
      let vz = w.speed * Math.cos(w.dir) * 1.4;
      let vy = 0;
      if (w.I > 0) {
        vy = w.I * w.speed * 2.2 * Math.sin(sim.t * 2.1 + p.seed);
        vx += w.I * w.speed * 2 * Math.cos(sim.t * 1.7 + p.seed * 1.3);
      }
      p.x += vx * dt;
      p.y += vy * dt;
      p.z += vz * dt;
      if (Math.abs(p.x - focus.x) > REGION.x || p.z - focus.z > REGION.z || p.z - focus.z < -REGION.z - 5 || p.y < 0.5 || p.y > REGION.y + 5) respawn(p, focus, false);
      const k = 0.22;
      sPos.set([p.x, p.y, p.z, p.x - vx * k, p.y - vy * k, p.z - vz * k], i * 6);
    }
    streakGeo.setDrawRange(0, streakCount * 2);
    streakGeo.attributes.position.needsUpdate = true;
  }

  function updateFlag(t, sim) {
    const w = windAt(sim.t, { x: 4, y: 4.3, z: 8 }, sim.wind, sim.world);
    const out = Math.min(1, toMph(w.speed) / 14);
    flag.yaw.rotation.y = -Math.PI / 2 + w.dir;
    flag.droop.rotation.z = -(Math.PI / 2) * (1 - out) * 0.95;
    const pos = flag.geo.attributes.position;
    const speed = 4 + toMph(w.speed) * 0.6;
    for (let i = 0; i < pos.count; i++) {
      const x = flag.basePos[i * 3];
      pos.setZ(i, Math.sin(x * 4.5 - t * speed) * 0.09 * x * (0.3 + out));
    }
    pos.needsUpdate = true;
  }

  function swayTrees(t, sim) {
    const lean = Math.min(toMph(sim.wind.mean) / 40, 0.6) * 0.12;
    for (let i = 0; i < nearCount; i++) {
      const tr = trees[i];
      const a = lean + Math.sin(t * 1.6 + i) * lean * 0.5;
      q.setFromAxisAngle(v3.set(1, 0, 0), a);
      canopies.setMatrixAt(i, m4.compose(v3.set(tr.x, tr.h * 0.6, tr.z + a * tr.h * 0.3), q, s3.set(tr.r, tr.h * 0.45, tr.r)));
    }
    canopies.instanceMatrix.needsUpdate = true;
  }

  /**
   * opts: { display: {pos, spin} | null, follow: bool, helper: {x,z} | null }
   */
  function update(sim, dt, t, opts = {}) {
    const k = KITES[sim.kiteId];
    const next = getKite(sim.kiteId);
    if (next !== kite) {
      if (kite) kite.group.visible = false;
      kite = next;
      kite.group.visible = true;
      for (const l of kite.labels) l.visible = labelsOn;
      tail.last.set(1e9, 0, 0);
    }
    const hand = tmp2.set(sim.flyer.x, 1.5, sim.flyer.z);
    const kp = new THREE.Vector3(sim.pos.x, sim.pos.y, sim.pos.z);
    const dual = k.lines === 2;
    const g = kite.group;

    if (opts.display) {
      const d = opts.display;
      g.position.set(...d.pos);
      tmp.copy(camera.position).sub(g.position);
      tmp.y = 0;
      orient(g, tmp.applyAxisAngle(UP, Math.sin(t * 0.5) * 0.7 + (d.spin ?? 0)), UP);
    } else if (sim.mode === 'flying') {
      g.position.copy(kp);
      if (dual) orient(g, tmp.set(-sim.p.x, -sim.p.y, -sim.p.z), new THREE.Vector3(sim.u.x, sim.u.y, sim.u.z));
      else orient(g, tmp.copy(hand).sub(kp), UP, -0.9 * (1 - sim.lift), -0.5 * sim.phiV + sim.roll);
    } else if (sim.mode === 'snapped') {
      g.position.copy(kp);
      orient(g, tmp.set(Math.sin(sim.roll), 0.3, Math.cos(sim.roll)), UP, sim.roll * 0.6, sim.roll);
    } else {
      // On the ground: lying face-up, nose pointing away from the flyer.
      g.position.set(kp.x, 0.12, kp.z);
      orient(g, UP, tmp.set(kp.x - hand.x, 0, kp.z - hand.z + 0.001));
    }
    g.updateMatrixWorld();
    // No flying line is drawn in display mode, so hide its label there.
    for (const l of kite.labels) l.visible = labelsOn && !(opts.display && l.element.dataset.part === 'line');

    // Flyer and helper.
    aimPerson(flyer, sim.flyer, hand, opts.display ? new THREE.Vector3(sim.flyer.x, 2, sim.flyer.z + 10) : g.position);
    helper.group.visible = helper.shadow.visible = !!opts.helper;
    if (opts.helper) aimPerson(helper, opts.helper, hand, hand);

    // Flying line(s).
    const showLine = !opts.display && sim.mode !== 'snapped';
    lineA.line.visible = showLine;
    lineB.line.visible = showLine && dual;
    const tension = sim.mode === 'flying' ? Math.max(sim.G, 0.05 + 0.25 * sim.lift) : 0;
    if (showLine) {
      if (dual) {
        // Kite local +x is the flyer's right, so each hand runs to its own side of the kite.
        sagLine(lineA, handPos(flyer.armL, new THREE.Vector3()), kite.anchors.towL.getWorldPosition(new THREE.Vector3()), tension);
        sagLine(lineB, handPos(flyer.armR, new THREE.Vector3()), kite.anchors.towR.getWorldPosition(new THREE.Vector3()), tension);
      } else {
        sagLine(lineA, handPos(flyer.armL, new THREE.Vector3()), kite.anchors.tow.getWorldPosition(new THREE.Vector3()), tension);
      }
    }

    const w = sim.w;
    // Close-up display: a short tail hanging still; in flight it streams downwind.
    const tailLen = sim.tail * k.size * KITE_VIS_SCALE * 0.9;
    const tailWind = opts.display ? { x: 0, z: 0 } : { x: w.speed * Math.sin(w.dir), z: w.speed * Math.cos(w.dir) };
    updateTail(dt, t, tailWind, { on: !dual && sim.tail > 0, length: opts.display ? Math.min(tailLen, 3.2) : tailLen });

    kiteShadow.visible = !opts.display;
    kiteShadow.position.set(g.position.x, 0.05, g.position.z);
    kiteShadow.material.opacity = Math.max(0.15, 1 - g.position.y / 60);
    kiteShadow.scale.setScalar(1 + g.position.y / 40);

    shell.position.copy(hand);
    shell.scale.setScalar(sim.L);
    shell.rotation.y = w.dir;

    // Camera.
    if (opts.follow) {
      // Side-on view: shows flyer, line angle and kite together.
      const dist = 18 + sim.L * 0.9;
      const mid = tmp.copy(hand).lerp(g.position, 0.5);
      view.pos.lerp(new THREE.Vector3(sim.flyer.x - dist * 0.85, 2 + dist * 0.1, sim.flyer.z - dist * 0.2), Math.min(1, dt * 2));
      view.target.lerp(mid, Math.min(1, dt * 3));
    }
    // Portrait screens show the scene in the top half only, so pull the camera back.
    const zoomOut = size.w < size.h ? 1.8 : 1;
    camera.position.copy(view.target).addScaledVector(tmp.subVectors(view.pos, view.target), zoomOut);
    camera.lookAt(view.target);

    updateStreaks(Math.min(dt, 0.05), sim, view.target);
    updateFlag(t, sim);
    swayTrees(t, sim);
  }

  function render() {
    renderer.render(scene, camera);
    labels.render(scene, camera);
  }

  return {
    renderer, camera, view,
    setSize,
    setFrame(x, y) {
      frame.x = x;
      frame.y = y;
      applyFrame();
    },
    showLabels(on) {
      labelsOn = on;
      if (kite) for (const l of kite.labels) l.visible = on;
    },
    setOverlays({ shell: sh = false, zone: z = false, spots: sp = false } = {}) {
      shell.visible = sh;
      zone.visible = z;
      spots.visible = sp;
    },
    lowerQuality() {
      renderer.setPixelRatio(1);
      streakCount = Math.floor(streakCount / 2);
      setSize(size.w, size.h);
    },
    update,
    render,
  };
}
