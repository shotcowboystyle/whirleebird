// The meadow: renderer, camera, landscape, flyer, kite, lines, tail, wind streaks and teaching overlays.
import * as THREE from 'three';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';

import { KITES } from '~/data/kites';
import { mulberry32 } from '~/sim/random';
import { isDualLine } from '~/sim/types';
import type { GroundPoint, Sim } from '~/sim/types';

import { KITE_VIS_SCALE } from '../kiteModels';
import { createFlag } from './flag';
import { createKiteCache } from './kites';
import type { LabelledKite } from './kites';
import { addGround, addPowerLineAndRoad, addTrees } from './landscape';
import { createLineFactory, sagLine } from './lines';
import { createSpots, createTurbulenceZone, createWindWindow } from './overlays';
import { aimPerson, createBlobShadows, createPerson, handPosition } from './people';
import { createStreaks } from './streaks';
import { createTail } from './tail';

const UP = new THREE.Vector3(0, 1, 0);
const LINE_PTS = 24;

export interface Overlays {
  shell?: boolean;
  zone?: boolean;
  spots?: boolean;
}

interface UpdateOptions {
  /** Show the kite close up at this position instead of where it flies. */
  display?: { pos: [number, number, number] } | null;
  /** Keep flyer, line and kite in view, side on. */
  follow?: boolean;
  /** Where a helper stands holding the kite, if there is one. */
  helper?: GroundPoint | null;
}

export function createWorld(
  canvas: HTMLCanvasElement,
  labelLayer: HTMLElement,
  { touch = false, reduced = false } = {}
) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2));
  const labels = new CSS2DRenderer({ element: labelLayer });

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9cc8ec);
  scene.fog = new THREE.Fog(0xe6ecd4, 160, 820);
  new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}assets/sky.jpg`, (sky) => {
    sky.mapping = THREE.EquirectangularReflectionMapping;
    sky.colorSpace = THREE.SRGBColorSpace;
    scene.background = sky;
  });
  const camera = new THREE.PerspectiveCamera(48, 1, 0.3, 2500);
  camera.position.set(-8, 3, -12);

  scene.add(new THREE.HemisphereLight(0xdcefff, 0xa9bf7a, 2.4));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
  sun.position.set(-60, 120, -40);
  scene.add(sun);

  // One seeded sequence for trees and streaks, so the meadow looks the same on every visit.
  const rand = mulberry32(11);
  addGround(scene);
  const trees = addTrees(scene, rand);
  addPowerLineAndRoad(scene);

  const blob = createBlobShadows(scene);
  const flyer = createPerson(scene, blob, 0xef6f4c);
  const helper = createPerson(scene, blob, 0x2a9d8f);
  helper.group.visible = false;
  helper.shadow.visible = false;
  const kiteShadow = blob(3);

  const flag = createFlag(scene);
  const lines = createLineFactory(scene);
  const lineA = lines.create(0x2b2b33, 1.4, LINE_PTS);
  const lineB = lines.create(0x2b2b33, 1.4, LINE_PTS);
  const tail = createTail(lines);
  const streaks = createStreaks(scene, rand, { touch, reduced });
  const shell = createWindWindow(scene);
  const zone = createTurbulenceZone(scene);
  const spots = createSpots(scene);

  const getKite = createKiteCache(scene);
  let kite: LabelledKite | null = null;
  let labelsOn = false;

  // ---------- camera and size ----------
  const view = { pos: new THREE.Vector3(-8, 3, -12), target: new THREE.Vector3(0, 8, 20) };
  const frame = { x: 0, y: 0 };
  let size = { w: 1, h: 1 };

  function applyFrame() {
    const { w, h } = size;
    if (frame.x || frame.y) {
      camera.setViewOffset(w, h, -frame.x * w, -frame.y * h, w, h);
    } else {
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();
  }
  function setSize(w: number, h: number) {
    size = { w, h };
    renderer.setSize(w, h, false);
    labels.setSize(w, h);
    camera.aspect = w / h;
    applyFrame();
    lines.setResolution(w, h);
  }

  // ---------- per frame ----------
  const mx = new THREE.Matrix4();
  const xA = new THREE.Vector3();
  const yA = new THREE.Vector3();
  const zA = new THREE.Vector3();

  /** Orient the kite: front (+z) toward `face`, nose (+y) toward `up`, then extra local pitch and roll. */
  function orient(obj: THREE.Object3D, face: THREE.Vector3, up: THREE.Vector3, pitch = 0, roll = 0) {
    zA.copy(face).normalize();
    yA.copy(up).addScaledVector(zA, -up.dot(zA)).normalize();
    xA.crossVectors(yA, zA);
    obj.quaternion.setFromRotationMatrix(mx.makeBasis(xA, yA, zA));
    obj.rotateX(pitch).rotateZ(roll);
  }

  function switchKite(next: LabelledKite) {
    if (next === kite) {
      return;
    }
    if (kite) {
      kite.group.visible = false;
    }
    kite = next;
    kite.group.visible = true;
    tail.reset();
  }

  function placeKite(g: THREE.Group, sim: Sim, t: number, hand: THREE.Vector3, display: UpdateOptions['display']) {
    const { x, y, z } = sim.pos;
    if (display) {
      g.position.set(...display.pos);
      const toCamera = camera.position.clone().sub(g.position).setY(0);
      orient(g, toCamera.applyAxisAngle(UP, Math.sin(t * 0.5) * 0.7), UP);
    } else if (sim.mode === 'flying') {
      g.position.set(x, y, z);
      if (isDualLine(sim)) {
        orient(g, new THREE.Vector3().copy(sim.p).negate(), new THREE.Vector3().copy(sim.u));
      } else {
        orient(g, hand.clone().sub(g.position), UP, -0.9 * (1 - sim.lift), -0.5 * sim.phiV + sim.roll);
      }
    } else if (sim.mode === 'snapped') {
      g.position.set(x, y, z);
      orient(g, new THREE.Vector3(Math.sin(sim.roll), 0.3, Math.cos(sim.roll)), UP, sim.roll * 0.6, sim.roll);
    } else {
      // On the ground: lying face-up, nose pointing away from the flyer.
      g.position.set(x, 0.12, z);
      orient(g, UP, new THREE.Vector3(x - hand.x, 0, z - hand.z + 0.001));
    }
    g.updateMatrixWorld();
  }

  function placeLines({ anchors }: LabelledKite, sim: Sim, visible: boolean) {
    const dual = isDualLine(sim);
    lineA.line.visible = visible;
    lineB.line.visible = visible && dual;
    if (!visible) {
      return;
    }
    const tension = sim.mode === 'flying' ? Math.max(sim.G, 0.05 + 0.25 * sim.lift) : 0;
    const at = (anchor: THREE.Object3D) => anchor.getWorldPosition(new THREE.Vector3());
    // Kite local +x is the flyer's right, so each hand runs to its own side of the kite.
    sagLine(lineA, handPosition(flyer.armL), at((dual && anchors.towL) || anchors.tow), tension);
    if (dual) {
      sagLine(lineB, handPosition(flyer.armR), at(anchors.towR ?? anchors.tow), tension);
    }
  }

  function moveCamera(sim: Sim, dt: number, hand: THREE.Vector3, kitePos: THREE.Vector3, follow: boolean) {
    if (follow) {
      // Side-on view: shows flyer, line angle and kite together.
      const dist = 18 + sim.L * 0.9;
      const beside = new THREE.Vector3(sim.flyer.x - dist * 0.85, 2 + dist * 0.1, sim.flyer.z - dist * 0.2);
      view.pos.lerp(beside, Math.min(1, dt * 2));
      view.target.lerp(hand.clone().lerp(kitePos, 0.5), Math.min(1, dt * 3));
    }
    // Portrait screens show the scene in the top half only, so pull the camera back.
    const zoomOut = size.w < size.h ? 1.8 : 1;
    camera.position.copy(view.pos).sub(view.target).multiplyScalar(zoomOut).add(view.target);
    camera.lookAt(view.target);
  }

  function update(sim: Sim, dt: number, t: number, { display, follow = false, helper: helperAt }: UpdateOptions = {}) {
    const current = getKite(sim.kiteId);
    switchKite(current);
    const g = current.group;
    const hand = new THREE.Vector3(sim.flyer.x, 1.5, sim.flyer.z);
    placeKite(g, sim, t, hand, display);
    // No flying line is drawn in display mode, so hide its label there.
    for (const l of current.labels) {
      l.visible = labelsOn && !(display && l.element.dataset.part === 'line');
    }

    aimPerson(flyer, sim.flyer, display ? new THREE.Vector3(sim.flyer.x, 2, sim.flyer.z + 10) : g.position);
    helper.group.visible = !!helperAt;
    helper.shadow.visible = !!helperAt;
    if (helperAt) {
      aimPerson(helper, helperAt, hand);
    }
    placeLines(current, sim, !display && sim.mode !== 'snapped');

    const { w } = sim;
    // Close-up display: a short tail hanging still; in flight it streams downwind.
    const flyingLength = isDualLine(sim) ? 0 : sim.tail * KITES[sim.kiteId].size * KITE_VIS_SCALE * 0.9;
    const tailWind = display ? { x: 0, z: 0 } : { x: w.speed * Math.sin(w.dir), z: w.speed * Math.cos(w.dir) };
    tail.update(dt, t, tailWind, current.anchors.tail, display ? Math.min(flyingLength, 3.2) : flyingLength);

    kiteShadow.visible = !display;
    kiteShadow.position.set(g.position.x, 0.05, g.position.z);
    kiteShadow.material.opacity = Math.max(0.15, 1 - g.position.y / 60);
    kiteShadow.scale.setScalar(1 + g.position.y / 40);

    shell.position.copy(hand);
    shell.scale.setScalar(sim.L);
    shell.rotation.y = w.dir;

    moveCamera(sim, dt, hand, g.position, follow);
    streaks.update(Math.min(dt, 0.05), sim, view.target);
    flag.update(t, sim);
    trees.sway(t, sim);
  }

  return {
    renderer,
    camera,
    view,
    setSize,
    update,
    /** Shift the picture by a fraction of the screen, to make room for the text card. */
    setFrame(x: number, y: number) {
      frame.x = x;
      frame.y = y;
      applyFrame();
    },
    showLabels(on: boolean) {
      labelsOn = on;
      for (const l of kite?.labels ?? []) {
        l.visible = on;
      }
    },
    setOverlays(on: Overlays = {}) {
      shell.visible = on.shell ?? false;
      zone.visible = on.zone ?? false;
      spots.visible = on.spots ?? false;
    },
    lowerQuality() {
      renderer.setPixelRatio(1);
      streaks.halve();
      setSize(size.w, size.h);
    },
    render() {
      renderer.render(scene, camera);
      labels.render(scene, camera);
    },
  };
}

export type SceneWorld = ReturnType<typeof createWorld>;
