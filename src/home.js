// Homepage: one chapter per screen. Navigation, the text panel, the kite stage, pickers and the Details layer.
import './home.css';
import * as THREE from 'three';
import { gsap } from 'gsap';
import { buildKite } from './scene/kiteModels.js';
import { ANATOMY, KITES, SPOTS } from './data.js';
import { CHAPTERS, FLOOR } from './home/chapters.js';

const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const INK = { paper: '#f7f3ec', indigo: '#264653', coral: '#e76f51' };

// ---------- saved choices ----------
const saved = (key, valid, fallback) => {
  try {
    const v = localStorage.getItem(`whirleebird:${key}`);
    return v in valid ? v : fallback;
  } catch {
    // Safe to continue: storage is blocked (private mode), so the defaults are used.
    return fallback;
  }
};
const save = (key, v) => {
  try {
    localStorage.setItem(`whirleebird:${key}`, v);
  } catch {
    // Safe to continue: the choice just won't survive a reload.
  }
};

// ---------- sail patterns: drawn once, used for both the swatch and the sail texture ----------
const SAILS = {
  coral: ['Coral', (g, n) => fill(g, n, INK.coral)],
  split: ['Split', (g, n) => (fill(g, n, INK.coral), (g.fillStyle = INK.indigo), g.fillRect(0, 0, n / 2, n))],
  stripes: ['Stripes', (g, n) => {
    fill(g, n, INK.paper);
    g.fillStyle = INK.coral;
    for (let i = 0; i < 6; i += 2) g.fillRect(0, (i * n) / 6, n, n / 6);
    g.fillStyle = INK.indigo;
    g.fillRect(0, n * 0.5 - n / 48, n, n / 24);
  }],
  chevron: ['Chevron', (g, n) => {
    fill(g, n, INK.paper);
    g.lineWidth = n / 9;
    for (let i = -1; i < 5; i++) {
      g.strokeStyle = i % 2 ? INK.indigo : INK.coral;
      g.beginPath();
      g.moveTo(-n * 0.1, (i * n) / 4 + n * 0.3);
      g.lineTo(n / 2, (i * n) / 4);
      g.lineTo(n * 1.1, (i * n) / 4 + n * 0.3);
      g.stroke();
    }
  }],
};
function fill(g, n, color) {
  g.fillStyle = color;
  g.fillRect(0, 0, n, n);
}
const sailCanvas = {};
for (const [id, [, draw]] of Object.entries(SAILS)) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  draw(cv.getContext('2d'), 128);
  sailCanvas[id] = cv;
}

const KITE_ICON = {
  diamond: 'M12 2 20 10 12 22 4 10ZM12 2V22M4 10H20',
  delta: 'M12 4 22 18 12 15 2 18ZM12 4V15',
  sled: 'M5 4H19L17 20H7ZM9 4 10 20M15 4 14 20',
  box: 'M7 3H17V9H7ZM7 15H17V21H7ZM7 9V15M17 9V15',
  parafoil: 'M2 9Q12 3 22 9V13Q12 8 2 13ZM7 7.5V11M12 6.5V10.5M17 7.5V11',
  sport: 'M12 4 23 17 15 14 12 16 9 14 1 17ZM12 4V16',
};

// ---------- state ----------
const S = {
  kite: saved('kite', KITES, 'diamond'),
  sail: saved('sail', SAILS, 'coral'),
  part: null, wind: 10, spot: 'A', launch: 'hand', line: 2, lineS: 2, pattern: 'gentle', maneuver: 'eight', crash: 'too-little-wind',
  spin: 0, halfH: 0.85,
};
let index = -1;
const chapter = () => CHAPTERS[index];
const kiteNow = () => chapter().forceKite ?? S.kite;

// ---------- radio groups ----------
function setChecked(group, value) {
  for (const b of group.querySelectorAll('[role="radio"]')) {
    const on = b.dataset.value === value;
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
  }
  if (!group.querySelector('[tabindex="0"]')) group.querySelector('[role="radio"]')?.setAttribute('tabindex', '0');
}
function radioGroup(group, onPick) {
  group.addEventListener('click', (e) => {
    const b = e.target.closest('[role="radio"]');
    if (b && !b.disabled) onPick(b.dataset.value);
  });
  group.addEventListener('keydown', (e) => {
    const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!dir) return;
    const all = [...group.querySelectorAll('[role="radio"]:not([disabled])')];
    const next = all[(all.indexOf(document.activeElement) + dir + all.length) % all.length];
    if (!next) return;
    e.preventDefault();
    next.focus();
    onPick(next.dataset.value);
  });
}
const radio = (cls, value, label, inner = label) => `<button type="button" class="${cls}" role="radio" aria-checked="false" tabindex="-1" data-value="${value}" aria-label="${label}" title="${label}">${inner}</button>`;

// ---------- the stage ----------
function createStage() {
  const el = $('stage');
  const renderer = new THREE.WebGLRenderer({ canvas: $('canvas'), alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcdbfa9, 2.5));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(-2.5, 4, 5);
  scene.add(sun);

  const holder = new THREE.Group();
  holder.rotation.order = 'YXZ'; // ry turns the kite on the spot, rx tilts it, rz rolls it in its own plane
  scene.add(holder);
  const mats = {
    spar: new THREE.MeshLambertMaterial({ color: INK.indigo, flatShading: true }),
    bridle: new THREE.LineBasicMaterial({ color: INK.indigo }),
  };
  const sailMats = {};
  const sailMat = (id) => {
    if (!sailMats[id]) {
      const map = new THREE.CanvasTexture(sailCanvas[id]);
      map.colorSpace = THREE.SRGBColorSpace;
      sailMats[id] = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, flatShading: true });
    }
    return sailMats[id];
  };

  // Flying lines: two polylines; the second is used by the dual-line and tangle chapters.
  const LP = 28;
  const lineMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75 });
  const lineInk = new THREE.Color(INK.indigo);
  const lines = [0, 1].map(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LP * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(LP * 4).fill(0.15), 4)); // rgb is overwritten below; alpha per vertex
    const l = new THREE.Line(g, lineMat);
    l.frustumCulled = false;
    scene.add(l);
    return l;
  });

  // Tail: a short verlet chain drawn as a camera-facing ribbon.
  const TN = 22;
  const TAIL_LEN = 1.5;
  const tail = { pts: [], prev: [], fresh: true };
  for (let i = 0; i < TN; i++) tail.pts.push(new THREE.Vector3()), tail.prev.push(new THREE.Vector3());
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TN * 6), 3));
    const idx = [];
    for (let i = 0; i < TN - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    g.setIndex(idx);
    tail.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: INK.coral, side: THREE.DoubleSide }));
    tail.mesh.frustumCulled = false;
    scene.add(tail.mesh);
  }

  // Wind streaks: short hairlines drifting downwind (−Z).
  const SN = 20;
  const streaks = { at: [], mesh: null };
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SN * 6), 3));
    streaks.mesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x58717a, transparent: true, opacity: 0.3 }));
    streaks.mesh.frustumCulled = false;
    scene.add(streaks.mesh);
    for (let i = 0; i < SN; i++) streaks.at.push({ x: (((i * 7919) % 100) / 100 - 0.5) * 5.4, y: (((i * 104729) % 100) / 100 - 0.5) * 3.2, z: (((i * 1299709) % 100) / 100 - 0.5) * 9, len: 0.35 + ((i * 31) % 10) / 22 });
  }

  let kite = null;
  let kiteId = null;
  let kiteSail = null;
  let parts = []; // anatomy labels: { key, btn, line, dot, y }
  const size = { w: 1, h: 1 };
  const F = ['x', 'y', 'z', 'rx', 'ry', 'rz', 'k'];
  const zero = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, k: 1 };
  const cur = { ...zero };
  let from = { ...zero };
  const mix = { v: 1 };
  const cam = { yaw: 0, pitch: 0, y: 0, zoom: 1, shift: 0 };
  const orb = { yaw: 0, pitch: 0 };
  let clock = 0;
  let last = 0;
  const sheetShift = { x: 0, y: 0, zoom: 1 };
  const v = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const v3 = new THREE.Vector3();
  const floorEl = $('floor');
  const shadowEl = $('shadow');
  const partsEl = $('parts');
  const leadersEl = $('leaders');
  const sunEl = document.querySelector('.sun');
  const glow = { x: NaN, y: 0 };

  function setKite(id, sailId) {
    if (id === kiteId && sailId === kiteSail) return;
    if (kite) {
      holder.remove(kite.group);
      kite.group.traverse((o) => o.geometry?.dispose());
    }
    kite = buildKite(id, 1, { scale: 1, sail: sailMat(sailId), ...mats });
    const box = new THREE.Box3().setFromObject(kite.group);
    const dim = box.getSize(new THREE.Vector3());
    const k = 1.7 / Math.max(dim.x, dim.y);
    kite.group.scale.setScalar(k);
    kite.group.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-k);
    holder.add(kite.group);
    S.halfH = (dim.y * k) / 2;
    kite.hasTail = KITES[id].tail > 0;
    tail.fresh = true;
    kiteId = id;
    kiteSail = sailId;
    buildParts();
  }

  function buildParts() {
    // Top-to-bottom by height on the kite, so the leader lines fan out instead of crossing.
    const keys = Object.keys(kite.anchors).filter((k) => ANATOMY[k]).sort((a, b) => kite.anchors[b].position.y - kite.anchors[a].position.y);
    if (S.part && !keys.includes(S.part)) S.part = null;
    partsEl.innerHTML = keys.map((k) => radio('part', k, ANATOMY[k][0])).join('');
    leadersEl.innerHTML = keys.map(() => '<line/><circle r="2.5"/>').join('');
    parts = keys.map((key, i) => ({ key, btn: partsEl.children[i], line: leadersEl.children[2 * i], dot: leadersEl.children[2 * i + 1] }));
    setChecked(partsEl, S.part);
    measureParts();
  }
  function measureParts() {
    for (const p of parts) p.x = size.w - 2 - p.btn.offsetWidth - 8;
  }

  function resize() {
    size.w = el.clientWidth || 1;
    size.h = el.clientHeight || 1;
    renderer.setSize(size.w, size.h, false);
    camera.aspect = size.w / size.h;
    measureParts();
  }
  new ResizeObserver(resize).observe(el);

  const toScreen = (p) => {
    p.project(camera);
    p.x = (p.x * 0.5 + 0.5) * size.w;
    p.y = (-p.y * 0.5 + 0.5) * size.h;
    return p;
  };
  const wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

  function enter(ch, instant) {
    setKite(kiteNow(), S.sail);
    clock = 0;
    from = { ...cur, rx: wrap(cur.rx), ry: wrap(cur.ry), rz: wrap(cur.rz) };
    if (ch.id === 'anatomy') S.spin = wrap(S.spin);
    gsap.killTweensOf([mix, cam]);
    const target = { yaw: 0, pitch: 0, y: 0, zoom: 1, shift: 0, ...ch.cam };
    if (instant) {
      mix.v = 1;
      Object.assign(cam, target);
    } else {
      mix.v = 0;
      gsap.to(mix, { v: 1, duration: 1.1, ease: 'power2.inOut' });
      gsap.to(cam, { ...target, duration: 1.1, ease: 'power2.inOut' });
    }
    floorEl.classList.toggle('on', !!ch.floor);
    partsEl.hidden = ch.control?.type !== 'parts';
    leadersEl.style.display = ch.control?.type === 'parts' ? '' : 'none';
    $('schematic').hidden = ch.control?.type !== 'spots';
    streaks.mesh.visible = !!ch.streaks;
    measureParts();
  }

  /** fade: the line dissolves before it reaches the stage edge (it runs on to the flyer, far off-stage). */
  function writeLine(line, a, b, twist, fade = true) {
    const p = line.geometry.attributes.position;
    const col = line.geometry.attributes.color;
    for (let i = 0; i < LP; i++) {
      const s = i / (LP - 1);
      v3.lerpVectors(a, b, s);
      if (twist) {
        // Wind the pair around their shared centre line; the turn count fades to zero at the hands.
        const ang = twist.angle * (1 - s);
        const r = lerp(twist.r0, twist.r1, s) * twist.side;
        v2.lerpVectors(twist.c0, twist.c1, s);
        const helix = Math.min(1, s * 6);
        v3.lerp(v2.set(v2.x + r * Math.cos(ang), v2.y + r * Math.sin(ang), v2.z), helix);
      }
      p.setXYZ(i, v3.x, v3.y, v3.z);
      col.setXYZW(i, lineInk.r, lineInk.g, lineInk.b, fade ? clamp(1 - (s - 0.02) / 0.12, 0, 1) : 1);
    }
    p.needsUpdate = col.needsUpdate = true;
  }
  const lerp = (a, b, s) => a + (b - a) * s;
  const A = [new THREE.Vector3(), new THREE.Vector3()];
  const B = [new THREE.Vector3(), new THREE.Vector3()];
  const C0 = new THREE.Vector3();
  const C1 = new THREE.Vector3();

  function updateLines(ch) {
    const mode = ch.line ?? 'fly';
    const pair = mode === 'dual' || mode === 'twist';
    lines[1].visible = pair;
    if (!pair) {
      kite.anchors.tow.getWorldPosition(A[0]);
      if (mode === 'stub') kite.anchors.line.getWorldPosition(B[0]);
      else if (mode === 'floor') B[0].set(cur.x + 2.4, FLOOR + 0.01, cur.z + 1.6);
      else B[0].set(0.5, -7, 6);
      return writeLine(lines[0], A[0], B[0], null, mode === 'fly');
    }
    for (const i of [0, 1]) {
      const side = i ? 1 : -1;
      const anchor = kite.anchors[i ? 'towR' : 'towL'];
      if (anchor) anchor.getWorldPosition(A[i]);
      else kite.anchors.tow.getWorldPosition(A[i]).add(v.set(side * 0.28, 0, 0).applyQuaternion(holder.quaternion));
      B[i].set(side * 0.32, -7, 6);
    }
    C0.addVectors(A[0], A[1]).multiplyScalar(0.5);
    C1.addVectors(B[0], B[1]).multiplyScalar(0.5);
    const r0 = A[0].distanceTo(A[1]) / 2;
    for (const i of [0, 1]) writeLine(lines[i], A[i], B[i], mode === 'twist' ? { angle: cur.rz, r0, r1: 0.32, c0: C0, c1: C1, side: i ? 1 : -1 } : null);
  }

  function updateTail(ch, dt, t) {
    tail.mesh.visible = kite.hasTail;
    if (!kite.hasTail) return;
    const seg = (TAIL_LEN * cur.k) / (TN - 1);
    const anchor = kite.anchors.tail.getWorldPosition(v);
    const { pts, prev } = tail;
    const ground = ch.floor ? FLOOR + 0.01 : -Infinity; // the tail only lies down where the floor is drawn
    if (tail.fresh || reduced || anchor.distanceTo(pts[0]) > 1.2) {
      for (let i = 0; i < TN; i++) {
        pts[i].copy(anchor).y = Math.max(ground, anchor.y - i * seg);
        if (pts[i].y === ground) pts[i].x += (i * seg - (anchor.y - FLOOR)) * 0.9;
        prev[i].copy(pts[i]);
      }
      tail.fresh = false;
    } else {
      pts[0].copy(anchor);
      const wind = ch.tailWind ?? 1;
      const step = Math.min(dt, 1 / 30);
      for (let i = 1; i < TN; i++) {
        const p = pts[i];
        v2.subVectors(p, prev[i]).multiplyScalar(0.9);
        prev[i].copy(p);
        p.add(v2);
        p.x += (0.8 * wind + Math.sin(t * 4 + i * 0.45) * 1.2 * wind) * step * step;
        p.y += -12 * step * step;
        p.z += -3.2 * wind * step * step;
      }
      for (let it = 0; it < 3; it++) {
        for (let i = 1; i < TN; i++) {
          v2.subVectors(pts[i], pts[i - 1]);
          pts[i].copy(pts[i - 1]).addScaledVector(v2, seg / (v2.length() || 1));
          if (pts[i].y < ground) pts[i].y = ground;
        }
      }
    }
    const pos = tail.mesh.geometry.attributes.position;
    camera.getWorldDirection(v3);
    for (let i = 0; i < TN; i++) {
      v2.subVectors(pts[Math.min(i + 1, TN - 1)], pts[Math.max(i - 1, 0)]).cross(v3).setLength(cur.k * (0.02 - 0.015 * (i / (TN - 1))));
      pos.setXYZ(2 * i, pts[i].x + v2.x, pts[i].y + v2.y, pts[i].z + v2.z);
      pos.setXYZ(2 * i + 1, pts[i].x - v2.x, pts[i].y - v2.y, pts[i].z - v2.z);
    }
    pos.needsUpdate = true;
  }

  function updateStreaks(ch, dt, t) {
    if (!ch.streaks) return;
    const mph = ch.streaks(S, t);
    const speed = 0.5 + mph * 0.32;
    const pos = streaks.mesh.geometry.attributes.position;
    streaks.mesh.material.opacity = clamp(0.08 + mph / 45, 0.08, 0.5);
    streaks.at.forEach((p, i) => {
      p.z -= speed * dt;
      if (p.z < -4.5) p.z += 9;
      const len = p.len * (0.5 + mph / 18);
      pos.setXYZ(2 * i, p.x, p.y, p.z);
      pos.setXYZ(2 * i + 1, p.x, p.y, p.z - len);
    });
    pos.needsUpdate = true;
  }

  function updateOverlays(ch, dt) {
    // The glow trails the kite, so it never sits on empty stage.
    const k = toScreen(v.set(cur.x, cur.y, cur.z));
    if (Number.isNaN(glow.x) || !dt) Object.assign(glow, { x: k.x, y: k.y });
    else {
      glow.x += (k.x - glow.x) * Math.min(1, 2.5 * dt);
      glow.y += (k.y - glow.y) * Math.min(1, 2.5 * dt);
    }
    sunEl.style.transform = `translate(${(glow.x - size.w / 2).toFixed(1)}px, ${(glow.y - size.h * 0.47).toFixed(1)}px) translate(-50%, -50%)`;
    if (ch.floor) {
      const fy = toScreen(v.set(0, FLOOR, 0)).y;
      floorEl.style.transform = `translate(-50%, ${fy.toFixed(1)}px)`;
      const a = toScreen(v.set(cur.x, FLOOR, cur.z));
      const b = toScreen(v2.set(cur.x + 0.85 * cur.k, FLOOR, cur.z));
      const lift = 1 / (1 + Math.max(0, cur.y - FLOOR - 0.12) * 1.3);
      shadowEl.style.width = `${(2 * Math.hypot(b.x - a.x, b.y - a.y)).toFixed(1)}px`;
      shadowEl.style.transform = `translate(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px) translate(-50%, -50%) scale(${(0.5 + 0.5 * lift).toFixed(3)})`;
      shadowEl.style.opacity = (0.2 + 0.8 * lift).toFixed(3);
    } else shadowEl.style.opacity = 0;
    if (ch.control?.type === 'parts') {
      // Each label sits level with its point, nudged apart just enough not to overlap, so leaders run nearly flat and never cross.
      const gap = Math.min(26, (size.h - 24) / parts.length);
      for (const p of parts) p.a = toScreen(kite.anchors[p.key].getWorldPosition(new THREE.Vector3()));
      const order = [...parts].sort((m, n) => m.a.y - n.a.y);
      order.forEach((p, i) => (p.y = Math.max(p.a.y, i ? order[i - 1].y + gap : 12)));
      for (let i = order.length - 1; i >= 0; i--) order[i].y = Math.min(order[i].y, i < order.length - 1 ? order[i + 1].y - gap : size.h - 12);
      for (const p of parts) {
        const a = p.a;
        p.btn.style.top = `${p.y.toFixed(1)}px`;
        p.line.setAttribute('x1', a.x.toFixed(1));
        p.line.setAttribute('y1', a.y.toFixed(1));
        p.line.setAttribute('x2', p.x.toFixed(1));
        p.line.setAttribute('y2', p.y.toFixed(1));
        p.dot.setAttribute('cx', a.x.toFixed(1));
        p.dot.setAttribute('cy', a.y.toFixed(1));
        p.line.classList.toggle('on', p.key === S.part);
        p.dot.classList.toggle('on', p.key === S.part);
      }
    }
  }

  function frame(now) {
    const dt = reduced ? 0 : Math.min((now - last) / 1000, 0.1);
    last = now;
    clock += dt;
    const ch = chapter();
    const t = reduced ? (ch.still ?? 3) : clock;
    const p = { ...zero, ...ch.pose(t, S, dt) };
    for (const f of F) cur[f] = from[f] + (p[f] - from[f]) * mix.v;
    holder.position.set(cur.x, cur.y, cur.z);
    holder.rotation.set(cur.rx, cur.ry, cur.rz);
    holder.scale.setScalar(cur.k);

    const yaw = cam.yaw + orb.yaw;
    const pitch = cam.pitch + orb.pitch;
    const dist = (1.6 / Math.tan((camera.fov * Math.PI) / 360) / Math.min(1, camera.aspect)) * cam.zoom * sheetShift.zoom;
    camera.position.set(dist * Math.sin(yaw) * Math.cos(pitch), cam.y + dist * Math.sin(pitch), dist * Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(0, cam.y, 0);
    camera.setViewOffset(size.w, size.h, -(cam.shift + sheetShift.x) * size.w, sheetShift.y * size.h, size.w, size.h);
    camera.updateMatrixWorld(); // not in the scene graph; the overlays below project with it this frame
    scene.updateMatrixWorld(true);

    updateLines(ch);
    updateTail(ch, dt, t);
    updateStreaks(ch, dt, t);
    updateOverlays(ch, dt);
    renderer.render(scene, camera);
  }

  // Drag to orbit: free yaw, limited pitch; eases back to the chapter's framing on release.
  let drag = null;
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a')) return;
    gsap.killTweensOf(orb);
    drag = { x: e.clientX, y: e.clientY };
    el.setPointerCapture(e.pointerId);
    el.classList.add('drag', 'moved');
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag) return;
    orb.yaw -= (e.clientX - drag.x) * 0.008;
    orb.pitch = clamp(orb.pitch + (e.clientY - drag.y) * 0.006, -0.35, 0.35);
    drag = { x: e.clientX, y: e.clientY };
  });
  const release = () => {
    if (!drag) return;
    drag = null;
    el.classList.remove('drag');
    orb.yaw = wrap(orb.yaw);
    gsap.to(orb, { yaw: 0, pitch: 0, duration: reduced ? 0 : 1.1, ease: 'power3.out' });
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);

  resize();
  return {
    enter,
    setKite,
    start: () => renderer.setAnimationLoop(frame),
    replay: () => (clock = 0),
    setSheet(open) {
      // Slide the kite into whatever part of the stage the layer leaves uncovered.
      const sh = $('sheet');
      const coverX = clamp((sh.offsetLeft + sh.offsetWidth - el.offsetLeft) / el.offsetWidth, 0, 1);
      const coverY = clamp((el.offsetTop + el.offsetHeight - sh.offsetTop) / el.offsetHeight, 0, 1);
      const to = !open ? { x: 0, y: 0, zoom: 1 } : coverX > 0.95 ? { x: 0, y: coverY / 2, zoom: 1 + coverY * 0.7 } : { x: coverX / 2, y: 0, zoom: 1 + coverX * 0.7 };
      gsap.to(sheetShift, { ...to, duration: reduced ? 0 : 0.6, ease: 'power2.out' });
    },
  };
}

let stage = null;
try {
  stage = createStage();
} catch {
  // Safe to continue: no WebGL. The no-webgl class shows a static SVG kite; text and navigation still work.
  document.documentElement.classList.add('no-webgl');
}

// ---------- panel text ----------
const swapEls = [...document.querySelectorAll('.swap')];
const live = $('live');
const plain = (html) => Object.assign(document.createElement('div'), { innerHTML: html }).textContent;

function updateLines(announce = false) {
  const [a, b = ''] = chapter().lines(S);
  $('line1').innerHTML = a;
  $('line2').innerHTML = b;
  if (announce) live.textContent = plain(a);
}

function renderSlot() {
  const slot = $('slot');
  const ctl = chapter().control;
  slot.innerHTML = '';
  slot.removeAttribute('role');
  slot.removeAttribute('aria-label');
  if (!ctl) return;
  if (ctl.type === 'range') {
    slot.innerHTML = `<label class="field"><span class="label">${ctl.label} <output>${S[ctl.key]} ${ctl.unit}</output></span><input type="range" min="${ctl.min}" max="${ctl.max}" step="1" value="${S[ctl.key]}" /></label>`;
    slot.querySelector('input').addEventListener('input', (e) => {
      S[ctl.key] = +e.target.value;
      slot.querySelector('output').textContent = `${S[ctl.key]} ${ctl.unit}`;
      updateLines();
    });
    slot.querySelector('input').addEventListener('change', () => updateLines(true));
  } else if (ctl.type === 'choice' && ctl.options.length <= 4) {
    slot.setAttribute('role', 'radiogroup');
    slot.setAttribute('aria-label', ctl.label);
    slot.innerHTML = ctl.options.map(([v, name]) => radio('chip', v, name)).join('');
    setChecked(slot, S[ctl.key]);
  } else if (ctl.type === 'choice') {
    slot.innerHTML = `<label class="field"><span class="label">${ctl.label}</span><select>${ctl.options.map(([v, name]) => `<option value="${v}"${v === S[ctl.key] ? ' selected' : ''}>${name}</option>`).join('')}</select></label>`;
    slot.querySelector('select').addEventListener('change', (e) => pick(ctl, e.target.value));
  } else if (ctl.type === 'buttons') {
    slot.innerHTML = ctl.buttons.map(([name], i) => `<button type="button" class="chip" data-act="${i}">${name}</button>`).join('') + (ctl.link ? `<a class="chip" href="${ctl.link[1]}">${ctl.link[0]}</a>` : '');
  }
}
function pick(ctl, value) {
  S[ctl.key] = value;
  if (ctl.replay) stage?.replay();
  updateLines(true);
}
radioGroup($('slot'), (v) => {
  const ctl = chapter().control;
  setChecked($('slot'), v);
  pick(ctl, v);
});
$('slot').addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === undefined) return;
  const fn = chapter().control.buttons[act][1];
  if (fn === 'replay') stage?.replay();
  else fn(S);
});

function fillPanel() {
  const ch = chapter();
  $('numeral').innerHTML = `${String(index).padStart(2, '0')}<sup>/${CHAPTERS.length - 1}</sup>`;
  $('stepOf').textContent = (ch.label ?? `Chapter ${index} of ${CHAPTERS.length - 1}`) + (ch.note ? ` · ${ch.note}` : '');
  $('stepName').textContent = ch.title;
  $('detailsBtn').hidden = $('escKey').hidden = !ch.details;
  renderSlot();
  updateLines();
}
function swapText(instant) {
  gsap.killTweensOf(swapEls);
  if (instant) {
    fillPanel();
    gsap.set(swapEls, { opacity: 1, y: 0 });
    return;
  }
  gsap.to(swapEls, {
    opacity: 0, y: 8, duration: 0.2, ease: 'power1.in',
    onComplete() {
      fillPanel();
      gsap.fromTo(swapEls, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.04 });
    },
  });
}

// ---------- pickers ----------
const kitePick = $('kitePick');
const sailPick = $('sailPick');
kitePick.innerHTML = Object.entries(KITES).map(([id, k]) => radio('tile', id, k.name, `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${KITE_ICON[id]}"/></svg>`)).join('');
sailPick.innerHTML = Object.entries(SAILS).map(([id, [name]]) => radio('tile', id, name, '<canvas width="56" height="56" aria-hidden="true"></canvas>')).join('');
for (const b of sailPick.children) b.firstChild.getContext('2d').drawImage(sailCanvas[b.dataset.value], 0, 0, 56, 56);

function syncPickers() {
  const forced = chapter().forceKite;
  setChecked(kitePick, kiteNow());
  setChecked(sailPick, S.sail);
  for (const b of kitePick.children) b.disabled = !!forced && b.dataset.value !== forced;
  $('kiteName').textContent = kiteNow(); // the id doubles as the short name; tiles carry the full one
  $('sailName').textContent = SAILS[S.sail][0];
}
radioGroup(kitePick, (id) => {
  if (chapter().forceKite) return;
  S.kite = id;
  save('kite', id);
  stage?.setKite(id, S.sail);
  syncPickers();
  updateLines(true);
});
radioGroup(sailPick, (id) => {
  S.sail = id;
  save('sail', id);
  stage?.setKite(kiteNow(), id);
  syncPickers();
});

// Stage controls: anatomy labels and the spot markers.
radioGroup($('parts'), (key) => {
  S.part = S.part === key ? null : key;
  setChecked($('parts'), S.part);
  updateLines(true);
});
const spotX = (z) => ((20 + ((z + 110) / 272) * 260) / 300) * 100;
$('spots').innerHTML = SPOTS.map((s) => radio('spot', s.id, `Spot ${s.id}`, s.id)).join('');
for (const b of $('spots').children) b.style.left = `${spotX(SPOTS.find((s) => s.id === b.dataset.value).z)}%`;
radioGroup($('spots'), (id) => {
  S.spot = id;
  setChecked($('spots'), id);
  updateLines(true);
});
setChecked($('spots'), S.spot);

// ---------- rail ----------
const rail = $('rail');
rail.insertAdjacentHTML('beforeend', CHAPTERS.map((ch, i) => `<li><button type="button" class="dot" data-i="${i}" aria-label="${i ? `Chapter ${i}: ` : ''}${ch.rail}"><i></i><span aria-hidden="true">${ch.rail}</span></button></li>`).join(''));
const dots = [...rail.querySelectorAll('.dot')];
rail.addEventListener('click', (e) => {
  const d = e.target.closest('.dot');
  if (d) go(+d.dataset.i);
});

// ---------- details layer ----------
const sheet = $('sheet');
const sheetBody = $('sheetBody');
const sheetPage = $('sheetPage');
const detailsBtn = $('detailsBtn');
let sheetOpen = false;
let pages = [];
let pageI = 0;

function showPage(i) {
  pageI = clamp(i, 0, pages.length - 1);
  sheetPage.replaceChildren(...pages[pageI]);
  sheetPage.style.fontSize = pages[pageI].fontSize ?? '';
  $('pgNum').textContent = `${pageI + 1} / ${pages.length}`;
  $('pgPrev').disabled = pageI === 0;
  $('pgNext').disabled = pageI === pages.length - 1;
  $('pager').hidden = pages.length < 2;
}
/** Split the chapter's units into pages that fit the layer, so nothing inside it ever scrolls. */
function pack() {
  const ch = chapter();
  const units = typeof ch.details === 'function' ? ch.details(S) : ch.details;
  const nodes = units.map((u) => {
    const head = u.startsWith('#');
    const n = document.createElement(u.startsWith('<figure') ? 'div' : head ? 'h3' : 'p');
    n.innerHTML = head ? u.slice(1) : u;
    return n;
  });
  sheet.classList.remove('fit');
  const room = sheetBody.clientHeight - parseFloat(getComputedStyle(sheetBody).paddingTop);
  pages = [[]];
  sheetPage.replaceChildren();
  for (const n of nodes) {
    const page = pages.at(-1);
    sheetPage.append(n);
    page.push(n);
    if (sheetPage.offsetHeight <= room || page.length === 1) continue;
    const carry = [page.pop()];
    if (page.length > 1 && page.at(-1).tagName === 'H3') carry.unshift(page.pop()); // keep a heading with what follows it
    pages.push(carry);
    sheetPage.replaceChildren(...carry);
  }
  // A unit too tall for the layer on its own (a long caption on a small phone) is set smaller rather than clipped.
  for (const page of pages) {
    sheetPage.replaceChildren(...page);
    sheetPage.style.fontSize = '';
    for (let px = parseFloat(getComputedStyle(sheetPage).fontSize); sheetPage.offsetHeight > room && px > 11; ) sheetPage.style.fontSize = page.fontSize = `${(px -= 0.5)}px`;
  }
  sheet.classList.toggle('fit', pages.length === 1);
  showPage(pageI);
}
function openSheet() {
  if (sheetOpen || !chapter().details) return;
  sheetOpen = true;
  pageI = 0;
  $('sheetTitle').textContent = `Details · ${chapter().rail}`;
  $('sheetClassic').href = `/classic.html#${chapter().id === 'hero' ? 'top' : chapter().id}`;
  sheet.inert = false;
  sheet.classList.add('open');
  detailsBtn.setAttribute('aria-expanded', 'true');
  pack();
  sheet.focus();
  stage?.setSheet(true);
}
function closeSheet() {
  if (!sheetOpen) return;
  sheetOpen = false;
  if (sheet.contains(document.activeElement)) detailsBtn.focus();
  sheet.inert = true;
  sheet.classList.remove('open');
  detailsBtn.setAttribute('aria-expanded', 'false');
  stage?.setSheet(false);
}
detailsBtn.addEventListener('click', () => (sheetOpen ? closeSheet() : openSheet()));
$('sheetClose').addEventListener('click', () => (detailsBtn.focus(), closeSheet()));
$('pgPrev').addEventListener('click', () => showPage(pageI - 1));
$('pgNext').addEventListener('click', () => showPage(pageI + 1));
document.addEventListener('pointerdown', (e) => {
  if (sheetOpen && !sheet.contains(e.target) && !detailsBtn.contains(e.target)) closeSheet();
});
addEventListener('resize', () => sheetOpen && pack());

// ---------- navigation ----------
const autoBtn = $('autoBtn');
let autoTimer = 0;
function setAuto(on) {
  clearInterval(autoTimer);
  autoTimer = 0;
  if (on && !reduced && index < CHAPTERS.length - 1) autoTimer = setInterval(() => (index < CHAPTERS.length - 1 ? go(index + 1, { keepAuto: true }) : setAuto(false)), 7000);
  autoBtn.setAttribute('aria-pressed', String(!!autoTimer));
}
if (reduced) autoBtn.disabled = true; // reduced motion: no auto-play
autoBtn.addEventListener('click', () => setAuto(!autoTimer));

function go(i, { instant = false, keepAuto = false } = {}) {
  i = clamp(i, 0, CHAPTERS.length - 1);
  if (i === index) return;
  const first = index < 0;
  closeSheet();
  if (!keepAuto) setAuto(false);
  index = i;
  const ch = chapter();
  history.replaceState(null, '', `#${ch.id}`);
  document.title = `${ch.title} — Whirleebird`;
  dots.forEach((d, n) => {
    d.classList.toggle('done', n < i);
    if (n === i) d.setAttribute('aria-current', 'step');
    else d.removeAttribute('aria-current');
  });
  $('railFill').style.width = `${(i / (CHAPTERS.length - 1)) * (100 - 100 / CHAPTERS.length)}%`;
  $('prevBtn').disabled = i === 0;
  $('nextBtn').disabled = i === CHAPTERS.length - 1;
  if (!first) live.textContent = `Chapter ${i + 1} of ${CHAPTERS.length}: ${ch.title}`;
  syncPickers();
  swapText(instant || reduced || first);
  stage?.enter(ch, instant || reduced || first);
}
const fromHash = () => {
  const id = location.hash.slice(1);
  return Math.max(0, CHAPTERS.findIndex((ch) => ch.id === id));
};
$('prevBtn').addEventListener('click', () => go(index - 1));
$('nextBtn').addEventListener('click', () => go(index + 1));
addEventListener('hashchange', () => go(fromHash()));

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape') return closeSheet();
  const t = e.target instanceof Element ? e.target : null;
  if (t?.closest('input, select, textarea')) return;
  const arrow = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (arrow && t?.closest('[role="radiogroup"]')) return; // arrows move within the group
  if (arrow) sheetOpen ? showPage(pageI + arrow) : go(index + arrow);
  else if (e.key === 'Home') go(0);
  else if (e.key === 'End') go(CHAPTERS.length - 1);
  else if (e.key === 'p' || e.key === 'P') setAuto(!autoTimer);
  else return;
  e.preventDefault();
});

// Wheel: one chapter per gesture. The lock holds until the wheel has been quiet for a moment, so trackpad inertia can't skip chapters.
let wheelIdle = 0;
addEventListener('wheel', (e) => {
  const locked = !!wheelIdle;
  clearTimeout(wheelIdle);
  wheelIdle = setTimeout(() => (wheelIdle = 0), 220);
  const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
  if (locked || sheetOpen || Math.abs(d) < 4 || e.ctrlKey) return;
  go(index + Math.sign(d));
}, { passive: true });

// Horizontal swipe on touch, anywhere but the stage (where a drag turns the kite) and form controls.
let swipe = null;
const page = $('page');
page.addEventListener('pointerdown', (e) => {
  swipe = e.pointerType === 'touch' && !e.target.closest('.stage, .sheet, input, select') ? { x: e.clientX, y: e.clientY } : null;
});
page.addEventListener('pointerup', (e) => {
  if (!swipe) return;
  const dx = e.clientX - swipe.x;
  const dy = e.clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) go(index - Math.sign(dx));
});
page.addEventListener('pointercancel', () => (swipe = null));

go(fromHash(), { instant: true });
stage?.start();
