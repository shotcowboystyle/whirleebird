// The stage: one kite, its lines, tail and wind streaks, framed and posed by the current chapter.
import { gsap } from 'gsap';
import * as THREE from 'three';

import { KITES } from '~/data/kites';
import type { KiteId } from '~/data/kites';
import { byId, prefersReducedMotion } from '~/lib/dom';
import { clamp } from '~/lib/math';
import { buildKite } from '~/scene/kiteModels';
import type { KiteModel } from '~/scene/kiteModels';

import type { Pose } from '../chapters/poses';
import type { Chapter, Framing } from '../chapters/types';
import { INK, sailCanvas } from '../sails';
import type { SailId } from '../sails';
import { chapter, kiteOnStage, state } from '../state';
import { createBackdrop } from './backdrop';
import type { Size } from './backdrop';
import { createFlyingLines } from './lines';
import { createOrbit, wrapAngle } from './orbit';
import { createPartLabels } from './partLabels';
import { createStreaks } from './streaks';
import { createTail } from './tail';

const NEUTRAL: Required<Pose> = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, k: 1 };
const FRAMING: Framing = { yaw: 0, pitch: 0, y: 0, zoom: 1, shift: 0 };
/** Kites are scaled so their longer side is this many units. */
const KITE_SPAN = 1.7;

/** Throws where WebGL is unavailable. */
export function createStage() {
  const reduced = prefersReducedMotion();
  const el = byId('stage');
  const renderer = new THREE.WebGLRenderer({
    canvas: byId<HTMLCanvasElement>('canvas'),
    alpha: true,
    antialias: true,
  });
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

  const size: Size = { w: 1, h: 1 };
  const toScreen = (p: THREE.Vector3) => {
    p.project(camera);
    p.x = (p.x * 0.5 + 0.5) * size.w;
    p.y = (-p.y * 0.5 + 0.5) * size.h;
    return p;
  };

  const lines = createFlyingLines(scene, holder);
  const tail = createTail(scene, reduced);
  const streaks = createStreaks(scene);
  const backdrop = createBackdrop(toScreen);
  const labels = createPartLabels(toScreen);
  const orbit = createOrbit(el, reduced);

  // ---------- kite ----------
  const spar = new THREE.MeshLambertMaterial({ color: INK.indigo, flatShading: true });
  const bridle = new THREE.LineBasicMaterial({ color: INK.indigo });
  const sails: Partial<Record<SailId, THREE.Material>> = {};
  function sailMaterial(id: SailId) {
    const map = new THREE.CanvasTexture(sailCanvas(id));
    map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, flatShading: true });
  }

  let kite: { id: KiteId; sail: SailId; model: KiteModel } | null = null;

  function setKite(id: KiteId, sail: SailId) {
    if (kite?.id === id && kite.sail === sail) {
      return kite.model;
    }
    if (kite) {
      holder.remove(kite.model.group);
      kite.model.group.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) {
          o.geometry.dispose();
        }
      });
    }
    const model = buildKite(id, 1, { scale: 1, sail: (sails[sail] ??= sailMaterial(sail)), spar, bridle });
    const box = new THREE.Box3().setFromObject(model.group);
    const dim = box.getSize(new THREE.Vector3());
    const k = KITE_SPAN / Math.max(dim.x, dim.y);
    model.group.scale.setScalar(k);
    model.group.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-k);
    holder.add(model.group);
    state.halfH = (dim.y * k) / 2;
    tail.show(KITES[id].tail > 0);
    tail.reset();
    labels.build(model, size);
    kite = { id, sail, model };
    return model;
  }

  // ---------- moving between chapters ----------
  /** The pose on screen blends from the last chapter's (blend.v = 0) to this one's (1). */
  const pose = { ...NEUTRAL };
  let from = { ...NEUTRAL };
  const blend = { v: 1 };
  const framing = { ...FRAMING };
  const sheetShift = { x: 0, y: 0, zoom: 1 };
  let clock = 0;
  let last = 0;

  function enter(ch: Chapter, instant: boolean) {
    setKite(kiteOnStage(), state.sail);
    clock = 0;
    from = { ...pose, rx: wrapAngle(pose.rx), ry: wrapAngle(pose.ry), rz: wrapAngle(pose.rz) };
    if (ch.id === 'anatomy') {
      state.spin = wrapAngle(state.spin);
    }
    gsap.killTweensOf([blend, framing]);
    const target = { ...FRAMING, ...ch.cam };
    if (instant) {
      blend.v = 1;
      Object.assign(framing, target);
    } else {
      blend.v = 0;
      gsap.to(blend, { v: 1, duration: 1.1, ease: 'power2.inOut' });
      gsap.to(framing, { ...target, duration: 1.1, ease: 'power2.inOut' });
    }
    backdrop.showFloor(!!ch.floor);
    labels.show(ch.control?.type === 'parts');
    byId('schematic').hidden = ch.control?.type !== 'spots';
    streaks.show(!!ch.streaks);
    labels.measure(size);
  }

  function resize() {
    size.w = el.clientWidth || 1;
    size.h = el.clientHeight || 1;
    renderer.setSize(size.w, size.h, false);
    camera.aspect = size.w / size.h;
    labels.measure(size);
  }
  new ResizeObserver(resize).observe(el);
  resize();

  // ---------- per frame ----------
  function placeKite(target: Pose) {
    for (const key of Object.keys(NEUTRAL) as (keyof Pose)[]) {
      pose[key] = from[key] + ((target[key] ?? NEUTRAL[key]) - from[key]) * blend.v;
    }
    holder.position.set(pose.x, pose.y, pose.z);
    holder.rotation.set(pose.rx, pose.ry, pose.rz);
    holder.scale.setScalar(pose.k);
  }

  function placeCamera() {
    const yaw = framing.yaw + orbit.yaw;
    const pitch = framing.pitch + orbit.pitch;
    const fit = 1.6 / Math.tan((camera.fov * Math.PI) / 360) / Math.min(1, camera.aspect);
    const dist = fit * framing.zoom * sheetShift.zoom;
    camera.position.set(
      dist * Math.sin(yaw) * Math.cos(pitch),
      framing.y + dist * Math.sin(pitch),
      dist * Math.cos(yaw) * Math.cos(pitch)
    );
    camera.lookAt(0, framing.y, 0);
    const { w, h } = size;
    camera.setViewOffset(w, h, -(framing.shift + sheetShift.x) * w, sheetShift.y * h, w, h);
    camera.updateMatrixWorld(); // not in the scene graph; the overlays below project with it this frame
  }

  function frame(now: number) {
    const dt = reduced ? 0 : Math.min((now - last) / 1000, 0.1);
    last = now;
    clock += dt;
    const ch = chapter();
    const t = reduced ? (ch.still ?? 3) : clock;
    const model = setKite(kiteOnStage(), state.sail);
    placeKite(ch.pose(t, state, dt));
    placeCamera();
    scene.updateMatrixWorld(true);

    lines.update(model, ch.line ?? 'fly', pose);
    if (KITES[kiteOnStage()].tail > 0) {
      const anchor = model.anchors.tail.getWorldPosition(new THREE.Vector3());
      tail.update({ anchor, scale: pose.k, onFloor: !!ch.floor, wind: ch.tailWind ?? 1, dt, t, camera });
    }
    if (ch.streaks) {
      streaks.update(ch.streaks(state, t), dt);
    }
    backdrop.update(pose, size, !!ch.floor, dt);
    if (ch.control?.type === 'parts') {
      labels.update(size);
    }
    renderer.render(scene, camera);
  }

  return {
    enter,
    setKite,
    start: () => renderer.setAnimationLoop(frame),
    /** Play the chapter's movement again from the beginning. */
    replay() {
      clock = 0;
    },
    /** Slide the kite into whatever part of the stage the details layer leaves uncovered. */
    makeRoomFor(sheet: HTMLElement | null) {
      const to = sheet ? uncovered(el, sheet) : { x: 0, y: 0, zoom: 1 };
      gsap.to(sheetShift, { ...to, duration: reduced ? 0 : 0.6, ease: 'power2.out' });
    },
  };
}

function uncovered(stage: HTMLElement, sheet: HTMLElement) {
  const coverX = clamp((sheet.offsetLeft + sheet.offsetWidth - stage.offsetLeft) / stage.offsetWidth, 0, 1);
  const coverY = clamp((stage.offsetTop + stage.offsetHeight - sheet.offsetTop) / stage.offsetHeight, 0, 1);
  return coverX > 0.95
    ? { x: 0, y: coverY / 2, zoom: 1 + coverY * 0.7 }
    : { x: coverX / 2, y: 0, zoom: 1 + coverX * 0.7 };
}

export type Stage = ReturnType<typeof createStage>;
