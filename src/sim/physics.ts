// Kite flight model. Pure and deterministic: no three.js, no Math.random, no clocks.
// Frame: flyer's hands at (flyer.x, 1.5, flyer.z); wind blows toward +z (rotated by dir about y).
// ponytail: kinematic "wind window" model tuned for teaching, not aerodynamics. Swap in a
// force-based model only if the lessons need it.
import type { CrashCause } from '~/data/crashes';
import { KITES } from '~/data/kites';
import type { Kite, KiteId } from '~/data/kites';
import type { WindPattern } from '~/data/wind';
import { WORLD } from '~/data/world';
import type { World } from '~/data/world';
import { smoothstep } from '~/lib/math';
import { mph } from '~/lib/units';
import { add, cross, dot, norm, scale, sub } from '~/lib/vec3';
import type { Vec3 } from '~/lib/vec3';

import { HAND, obstacleHit } from './obstacles';
import { isDualLine } from './types';
import type { DualLineSim, GroundPoint, LaunchMethod, Sim, SimInput, SimMode, SingleLineSim } from './types';
import { F_SWING, createWind, noise, windAt } from './wind';

const TAU_RISE = 1.5;
const OMEGA = 1.3;
const REEL_SPEED = 1.5; // m/s line taken in at full input
const LETOUT_SPEED = 3; // m/s line paid out at full input
const SNAP_TIME = 0.1;

const tangentUp = (p: Vec3) => norm(sub({ x: 0, y: 1, z: 0 }, scale(p, p.y)));

interface SimOptions {
  kite?: KiteId;
  pattern: WindPattern;
  seed?: number;
  flyer?: GroundPoint;
  tail?: number;
  tow?: number;
  lineLength?: number;
  unequal?: boolean;
  world?: World;
}

export function createSim({
  kite = 'delta',
  pattern,
  seed = 1,
  flyer = { x: 0, z: 0 },
  tail,
  tow = 0,
  lineLength = 60,
  unequal = false,
  world = WORLD,
}: SimOptions): Sim {
  const k: Kite = KITES[kite];
  const base = {
    kiteId: kite,
    world,
    flyer,
    seed,
    wind: createWind(pattern, seed),
    tail: tail ?? k.tail,
    tow,
    unequal,
    lineLength,
    L: lineLength,
    t: 0,
    mode: 'ground' as const,
    cause: null,
    theta: 0,
    phi: 0,
    phiV: 0,
    roll: 0,
    diving: false,
    v: 0,
    twist: 0,
    lastHardSteer: -99,
    cosA: 0,
    lift: 0,
    over: 0,
    Va: 0,
    G: 0,
    h: 0,
    peakVa: 0,
    lowLiftT: 0,
    snapT: 0,
    pumpT: 0,
    pumpHeld: false,
    grace: 0,
    sinkCause: null,
    diveCause: null,
    pos: { x: flyer.x, y: 0.3, z: flyer.z + 2 },
    w: { speed: 0, dir: 0, I: 0, inZone: false },
  };
  let sim: Sim;
  if (k.lines === 2) {
    const p = norm({ x: 0, y: -1.2 / lineLength, z: 1 });
    sim = { ...base, k, p, u: tangentUp(p) };
  } else {
    sim = { ...base, k, p: null, u: null };
  }
  updatePos(sim);
  return sim;
}

/** 'hand': the kite is held up next to you. 'long': a helper holds it out at line length. */
export function launch<T extends Sim>(sim: T, method: LaunchMethod = 'hand'): T {
  Object.assign(sim, {
    mode: 'flying',
    cause: null,
    diving: false,
    roll: 0,
    phi: 0,
    phiV: 0,
    lowLiftT: 0,
    snapT: 0,
    sinkCause: null,
    diveCause: null,
    peakVa: 0,
    grace: 1,
  });
  if (isDualLine(sim)) {
    sim.L = sim.lineLength;
    sim.p = norm({ x: 0, y: 0.02, z: 1 });
    sim.u = tangentUp(sim.p);
    sim.v = 4;
    sim.twist = 0;
  } else if (method === 'long') {
    sim.L = Math.max(30, Math.min(sim.lineLength, 60));
    sim.theta = Math.asin(0.2 / sim.L);
  } else {
    sim.L = 5;
    sim.theta = Math.asin(0.7 / sim.L);
  }
  updatePos(sim);
  return sim;
}

export function step(sim: Sim, input: SimInput, dt: number): Sim {
  sim.t += dt;
  if (sim.mode === 'snapped') {
    return drift(sim, dt);
  }
  if (sim.mode !== 'flying') {
    sim.w = windAt(sim.t, sim.pos, sim.wind, sim.world);
    return sim;
  }
  sim.grace = Math.max(0, sim.grace - dt);
  sim.w = windAt(sim.t, sim.pos, sim.wind, sim.world);
  if (isDualLine(sim)) {
    stepDual(sim, input, dt);
  } else {
    stepSingle(sim, input, dt);
  }
  if (Number.isNaN(sim.theta) || Number.isNaN(sim.pos.y)) {
    throw new TypeError('kite sim produced NaN');
  }
  return sim;
}

/** Flyable wind for this setup in m/s: tail and tow point shift the kite's own range. */
function effRange(sim: Sim): [number, number] {
  const { k, tail: T, tow: b } = sim;
  return [mph(k.min) * (1 + 0.03 * T + 0.1 * b), mph(k.max) * (1 + 0.05 * T + 0.15 * b)];
}

function stepSingle(sim: SingleLineSim, input: SimInput, dt: number) {
  const { k, w } = sim;
  const reelIn = Math.max(0, input.reel ?? 0) * REEL_SPEED;
  const letOut = Math.max(0, -(input.reel ?? 0)) * LETOUT_SPEED;
  if (input.pump && !sim.pumpHeld) {
    sim.pumpT = 0.3;
  }
  sim.pumpHeld = !!input.pump;
  const pumping = sim.pumpT > 0;
  sim.pumpT = Math.max(0, sim.pumpT - dt);

  const Va = Math.max(0, w.speed + Math.min(reelIn, 1.3) - Math.min(0.15 * letOut, 0.45) + (pumping ? 1.5 : 0));
  const reelNet = letOut - reelIn - (pumping ? 2 : 0);
  sim.L = Math.max(3, Math.min(sim.lineLength, sim.L + reelNet * dt));

  const [minEff, maxEff] = effRange(sim);
  const lift = smoothstep(0.85 * minEff, 1.2 * minEff, Va);
  const over = Math.max(0, Va / maxEff - 1);
  Object.assign(sim, { Va, lift, over });
  sim.peakVa = Math.max(sim.peakVa - dt, Va);
  sim.G = (Va / (1.6 * maxEff)) ** 2 * (0.4 + 0.6 * lift);

  if (sim.diving) {
    sim.theta -= ((1.8 * Math.max(Va, 3)) / sim.L) * dt;
    sim.roll += 6 * dt;
    sim.phiV *= 0.98;
    sim.phi += sim.phiV * dt;
  } else {
    // Taking in line → higher and closer; letting out → lower and farther (AKA).
    const thetaEq = k.thetaMax * lift * (1 - 0.4 * over) - 0.6 * (1 - lift);
    // Rise with a lag; sink no faster than the kite's fall speed (box kites drop fastest — AKA).
    const rate =
      thetaEq < sim.theta ? Math.max(thetaEq - sim.theta, -k.sink / sim.L) : (thetaEq - sim.theta) / TAU_RISE;
    sim.theta += rate * dt + (0.5 * (reelIn - 0.5 * letOut) * dt) / sim.L;
    sim.theta = Math.min(sim.theta, 1.35);
    const T = sim.tail;
    const zeta = k.stab + (0.35 * T) / (T + 2) + 0.1 * sim.tow - 1.6 * over;
    const force = (0.25 * over + 7 * w.I) * OMEGA * OMEGA * noise(sim.t, F_SWING, sim.wind.ph3);
    const acc = -OMEGA * OMEGA * (sim.phi - w.dir) - 2 * zeta * OMEGA * sim.phiV + force;
    sim.phiV += acc * dt;
    sim.phi += sim.phiV * dt;
    if (Math.abs(sim.phi - w.dir) > 1) {
      sim.diving = true;
    }
  }
  sim.theta = Math.max(Math.asin(-(HAND - 0.1) / sim.L), sim.theta); // floor = kite on the ground
  updatePos(sim);
  classify(sim, dt, minEff);
}

function stepDual(sim: DualLineSim, input: SimInput, dt: number) {
  const { k, w } = sim;
  const wd = { x: Math.sin(w.dir), y: 0, z: Math.cos(w.dir) };
  const cosA = dot(sim.p, wd);
  const Va = w.speed;
  const [minEff, maxEff] = effRange(sim);
  const lift = smoothstep(0.85 * minEff, 1.2 * minEff, Va);
  const s = Math.max(-1, Math.min(1, (input.steer ?? 0) + (sim.unequal ? 0.2 : 0)));
  if (Math.abs(input.steer ?? 0) > 0.5) {
    sim.lastHardSteer = sim.t;
  }
  Object.assign(sim, { Va, lift, over: Math.max(0, Va / maxEff - 1), cosA });
  sim.peakVa = Math.max(sim.peakVa - dt, Va);

  const vT = cosA >= 0.15 ? Va * k.LD * cosA * lift : 0;
  sim.v += ((vT - sim.v) * dt) / 0.3;
  const sink = 2 * (1 - lift) + (cosA < 0.15 ? 0.5 : 0);

  const { L } = sim;
  let p = add(sim.p, scale(sim.u, (sim.v / L) * dt));
  p.y -= (sink / L) * dt;
  p = norm(p);
  let u = norm(sub(sim.u, scale(p, dot(sim.u, p))));
  const beta = s * k.turnRate * dt;
  const r = cross(p, u); // viewer's right, seen from the flyer
  u = norm(add(scale(u, Math.cos(beta)), scale(r, Math.sin(beta))));
  sim.p = p;
  sim.u = u;
  sim.twist += beta;
  sim.G = ((Va * (1 + k.LD * Math.max(cosA, 0))) / (1.6 * maxEff * (1 + k.LD))) ** 2;
  updatePos(sim);
  classify(sim, dt, minEff);
}

/** Why lift failed. A lull means it was flying well moments ago; otherwise there just wasn't enough wind. */
function sinkReason(sim: Sim, minEff: number): CrashCause {
  if (sim.w.inZone) {
    return 'turbulence';
  }
  return sim.peakVa > 1.2 * minEff && sim.peakVa > 1.5 * sim.Va ? 'lull' : 'too-little-wind';
}

function crash(sim: Sim, cause: CrashCause | null, mode: SimMode = 'crashed') {
  sim.mode = mode;
  sim.cause = cause;
  sim.G = 0;
}

/** A fast hit is about steering, whatever the wind; a slow one is a landing or a sink. */
function groundContactDual(sim: DualLineSim, minEff: number) {
  const impact = sim.v + 2 * (1 - sim.lift);
  if (impact >= 3) {
    crash(sim, sim.t - sim.lastHardSteer < 0.7 ? 'oversteer' : 'power-zone');
  } else if (!sim.sinkCause && sim.cosA < 0.3) {
    crash(sim, null, 'landed');
  } else {
    crash(sim, sim.sinkCause ?? sinkReason(sim, minEff));
  }
}

function classify(sim: Sim, dt: number, minEff: number) {
  // 1. Line overload.
  sim.snapT = sim.G > 1 ? sim.snapT + dt : 0;
  if (sim.snapT >= SNAP_TIME) {
    return crash(sim, 'line-snapped', 'snapped');
  }
  // 2. Obstacles.
  const hit = obstacleHit(sim.pos, sim.flyer, sim.world);
  if (hit) {
    return crash(sim, hit);
  }
  // 3. Sinking: latched once lift has failed for 1.5 s, cleared if it returns.
  if (sim.lift < 0.3 && sim.grace === 0) {
    sim.lowLiftT += dt;
    if (sim.lowLiftT >= (sim.w.inZone ? 0.7 : 1.5) && !sim.sinkCause) {
      sim.sinkCause = sinkReason(sim, minEff);
    }
  } else {
    sim.lowLiftT = 0;
    sim.sinkCause = null;
  }
  // 4. Overpowered dive (single-line).
  if (sim.diving && !sim.diveCause) {
    sim.diveCause = sim.w.inZone ? 'turbulence' : 'too-much-wind';
  }
  // 5. Ground contact.
  if (sim.h > 0.2 || sim.grace > 0) {
    return;
  }
  if (isDualLine(sim)) {
    return groundContactDual(sim, minEff);
  }
  crash(sim, sim.diveCause ?? sim.sinkCause ?? sinkReason(sim, minEff));
}

/** A snapped kite tumbles away downwind. */
function drift(sim: Sim, dt: number) {
  sim.w = windAt(sim.t, sim.pos, sim.wind, sim.world);
  if (sim.pos.y <= 0.2) {
    return sim;
  }
  sim.pos.z += sim.w.speed * 0.6 * Math.cos(sim.w.dir) * dt;
  sim.pos.x += sim.w.speed * 0.6 * Math.sin(sim.w.dir) * dt;
  sim.pos.y = Math.max(0.2, sim.pos.y - 1.2 * dt);
  sim.roll += 3 * dt;
  return sim;
}

function updatePos(sim: Sim) {
  const { flyer, L } = sim;
  if (isDualLine(sim)) {
    sim.pos = { x: flyer.x + L * sim.p.x, y: HAND + L * sim.p.y, z: flyer.z + L * sim.p.z };
  } else {
    const c = Math.cos(sim.theta);
    sim.pos = {
      x: flyer.x + L * c * Math.sin(sim.phi),
      y: HAND + L * Math.sin(sim.theta),
      z: flyer.z + L * c * Math.cos(sim.phi),
    };
  }
  sim.h = sim.pos.y;
}

/**
 * Good single-line technique as an input: pull in when the kite sags (adds apparent wind),
 * let line out while it pulls and climbs (AKA). Used by tests and story demos.
 */
export function autopilot(sim: Sim, targetL = 60): SimInput {
  if (isDualLine(sim) || sim.mode !== 'flying') {
    return { reel: 0 };
  }
  if (sim.lift < 0.6 && sim.L > 4) {
    return { reel: 1 };
  }
  if (sim.lift > 0.8 && sim.L < targetL - 0.5) {
    return { reel: -1 };
  }
  return { reel: sim.L > targetL + 0.5 ? 1 : 0 };
}

/** Advance with a fixed 1/120 s step; frameDt is clamped so a stalled tab can't explode it. */
export function advance(sim: Sim, input: SimInput, frameDt: number, acc: { t: number }) {
  const DT = 1 / 120;
  acc.t = Math.min(acc.t + Math.min(frameDt, 0.1), DT * 12);
  while (acc.t >= DT) {
    step(sim, input, DT);
    acc.t -= DT;
  }
  return acc;
}
