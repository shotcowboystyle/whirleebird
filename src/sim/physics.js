// Kite flight model. Pure and deterministic: no three.js, no Math.random, no clocks.
// Frame: flyer's hands at (flyer.x, 1.5, flyer.z); wind blows toward +z (rotated by dir about y).
// ponytail: kinematic "wind window" model tuned for teaching, not aerodynamics. Swap in a
// force-based model only if the lessons need it.
import { KITES, WORLD, mph } from '../data.js';

const HAND = 1.5;
const TAU_RISE = 1.5;
const OMEGA = 1.3;
const REEL_SPEED = 1.5; // m/s line taken in at full input
const LETOUT_SPEED = 3; // m/s line paid out at full input
const SNAP_TIME = 0.1;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const F_GUST = [0.05, 0.13, 0.31, 0.71];
const F_DIR = [0.015, 0.04, 0.09, 0.17];
const F_SWING = [0.29, 0.67, 1.13, 1.91];

// Sum of 4 sines, roughly in [-1, 1].
const noise = (t, f, ph) => Math.max(-1, Math.min(1, (Math.sin(6.2832 * f[0] * t + ph[0]) + Math.sin(6.2832 * f[1] * t + ph[1]) + Math.sin(6.2832 * f[2] * t + ph[2]) + Math.sin(6.2832 * f[3] * t + ph[3])) / 2.2));

/** pattern: {mean (mph at ~30 m), g, shift, events?: [{t, dur, mult}]} */
export function createWind(pattern, seed = 1) {
  const r = mulberry32(seed);
  const ph = () => [0, 0, 0, 0].map(() => r() * 6.2832);
  return { mean: mph(pattern.mean), g: pattern.g ?? 0, shift: pattern.shift ?? 0, events: pattern.events ?? [], ph1: ph(), ph2: ph(), ph3: ph() };
}

export const smoothstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Wind at world position {x, y, z}: speed (m/s), dir (rad about y), I (turbulence 0..0.8), inZone. */
export function windAt(t, pos, wind, world = WORLD) {
  let mult = 1;
  for (const e of wind.events) if (t >= e.t && t < e.t + e.dur) mult = e.mult;
  const ref = wind.mean * Math.max(0, 1 + wind.g * noise(t, F_GUST, wind.ph1)) * mult;
  // Wind gradient: pattern speed is what a kite meets at a typical 30 m; weaker near the ground.
  let speed = ref * Math.pow(Math.max(pos.y, 3) / 30, 1 / 12);
  const dir = wind.shift * noise(t, F_DIR, wind.ph2);
  let I = 0;
  let inZone = false;
  const tl = world.treeLine;
  if (tl) {
    const d = pos.z - tl.z;
    if (d > 0 && d < 7 * tl.h && pos.x > tl.x0 - tl.h && pos.x < tl.x1 + tl.h && pos.y < 2 * tl.h) {
      inZone = true;
      I = 0.8 * (1 - d / (7 * tl.h));
      // Slower and churning: AKA says turbulence lowers wind speed and makes launches hard.
      speed *= (0.4 + (0.6 * d) / (7 * tl.h)) * Math.max(0, 1 + 2 * I * noise(4 * t, F_GUST, wind.ph3));
    }
  }
  return { speed, dir, I, inZone };
}

export function createSim({ kite = 'delta', pattern, seed = 1, flyer = { x: 0, z: 0 }, tail, tow = 0, lineLength = 60, unequal = false, world = WORLD }) {
  const k = KITES[kite];
  const sim = {
    kiteId: kite, k, world, flyer, seed,
    wind: createWind(pattern, seed),
    tail: tail ?? k.tail, tow, unequal,
    lineLength, L: lineLength,
    t: 0, mode: 'ground', cause: null,
    theta: 0, phi: 0, phiV: 0, roll: 0, diving: false,
    p: null, u: null, v: 0, twist: 0, lastHardSteer: -99,
    lift: 0, over: 0, Va: 0, G: 0, h: 0, peakVa: 0, lowLiftT: 0, snapT: 0, pumpT: 0, pumpHeld: false, grace: 0,
    sinkCause: null, diveCause: null,
    pos: { x: flyer.x, y: 0.3, z: flyer.z + 2 },
    w: { speed: 0, dir: 0, I: 0, inZone: false },
  };
  if (k.lines === 2) {
    sim.p = norm({ x: 0, y: -1.2 / lineLength, z: 1 });
    sim.u = tangentUp(sim.p);
  }
  updatePos(sim);
  return sim;
}

/** method: 'hand' (kite held up next to you) | 'long' (helper holds it out at line length) */
export function launch(sim, method = 'hand') {
  Object.assign(sim, { mode: 'flying', cause: null, diving: false, roll: 0, phi: 0, phiV: 0, lowLiftT: 0, snapT: 0, sinkCause: null, diveCause: null, peakVa: 0, grace: 1 });
  if (sim.k.lines === 2) {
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

/** input: {reel: -1..1 (+ take in, − let out), pump: bool, steer: -1..1 (+ right)} */
export function step(sim, input, dt) {
  sim.t += dt;
  if (sim.mode === 'snapped') return drift(sim, dt);
  if (sim.mode !== 'flying') {
    sim.w = windAt(sim.t, sim.pos, sim.wind, sim.world);
    return sim;
  }
  sim.grace = Math.max(0, sim.grace - dt);
  sim.w = windAt(sim.t, sim.pos, sim.wind, sim.world);
  if (sim.k.lines === 2) stepDual(sim, input, dt);
  else stepSingle(sim, input, dt);
  if (Number.isNaN(sim.theta) || Number.isNaN(sim.pos.y)) throw new Error('kite sim produced NaN');
  return sim;
}

function effRange(sim) {
  const { k, tail: T, tow: b } = sim;
  return [mph(k.min) * (1 + 0.03 * T + 0.1 * b), mph(k.max) * (1 + 0.05 * T + 0.15 * b)];
}

function stepSingle(sim, input, dt) {
  const { k, w } = sim;
  const reelIn = Math.max(0, input.reel ?? 0) * REEL_SPEED;
  const letOut = Math.max(0, -(input.reel ?? 0)) * LETOUT_SPEED;
  if (input.pump && !sim.pumpHeld) sim.pumpT = 0.3;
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

  if (!sim.diving) {
    // Taking in line → higher and closer; letting out → lower and farther (AKA).
    const thetaEq = k.thetaMax * lift * (1 - 0.4 * over) - 0.6 * (1 - lift);
    // Rise with a lag; sink no faster than the kite's fall speed (box kites drop fastest — AKA).
    const rate = thetaEq < sim.theta ? Math.max(thetaEq - sim.theta, -k.sink / sim.L) : (thetaEq - sim.theta) / TAU_RISE;
    sim.theta += rate * dt + (0.5 * (reelIn - 0.5 * letOut) * dt) / sim.L;
    sim.theta = Math.min(sim.theta, 1.35);
    const T = sim.tail;
    const zeta = k.stab + (0.35 * T) / (T + 2) + 0.1 * sim.tow - 1.6 * over;
    const force = (0.25 * over + 7 * w.I) * OMEGA * OMEGA * noise(sim.t, F_SWING, sim.wind.ph3);
    const acc = -OMEGA * OMEGA * (sim.phi - w.dir) - 2 * zeta * OMEGA * sim.phiV + force;
    sim.phiV += acc * dt;
    sim.phi += sim.phiV * dt;
    if (Math.abs(sim.phi - w.dir) > 1) sim.diving = true;
  } else {
    sim.theta -= ((1.8 * Math.max(Va, 3)) / sim.L) * dt;
    sim.roll += 6 * dt;
    sim.phiV *= 0.98;
    sim.phi += sim.phiV * dt;
  }
  sim.theta = Math.max(Math.asin(-(HAND - 0.1) / sim.L), sim.theta); // floor = kite on the ground
  updatePos(sim);
  classify(sim, dt, minEff, maxEff);
}

function stepDual(sim, input, dt) {
  const { k, w } = sim;
  const wd = { x: Math.sin(w.dir), y: 0, z: Math.cos(w.dir) };
  const cosA = dot(sim.p, wd);
  const Va = w.speed;
  const [minEff, maxEff] = effRange(sim);
  const lift = smoothstep(0.85 * minEff, 1.2 * minEff, Va);
  const s = Math.max(-1, Math.min(1, (input.steer ?? 0) + (sim.unequal ? 0.2 : 0)));
  if (Math.abs(input.steer ?? 0) > 0.5) sim.lastHardSteer = sim.t;
  Object.assign(sim, { Va, lift, over: Math.max(0, Va / maxEff - 1), cosA });
  sim.peakVa = Math.max(sim.peakVa - dt, Va);

  const vT = cosA >= 0.15 ? Va * k.LD * cosA * lift : 0;
  sim.v += ((vT - sim.v) * dt) / 0.3;
  const sink = 2 * (1 - lift) + (cosA < 0.15 ? 0.5 : 0);

  const L = sim.L;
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
  classify(sim, dt, minEff, maxEff);
}

function classify(sim, dt, minEff, maxEff) {
  // 1. Line overload.
  sim.snapT = sim.G > 1 ? sim.snapT + dt : 0;
  if (sim.snapT >= SNAP_TIME) return crash(sim, 'line-snapped', 'snapped');
  // 2. Obstacles.
  const hit = obstacleHit(sim.pos, sim.flyer, sim.world);
  if (hit) return crash(sim, hit);
  // 3. Sinking: latched once lift has failed for 1.5 s, cleared if it returns.
  if (sim.lift < 0.3 && sim.grace === 0) {
    sim.lowLiftT += dt;
    if (sim.lowLiftT >= (sim.w.inZone ? 0.7 : 1.5) && !sim.sinkCause) sim.sinkCause = sinkReason(sim, minEff);
  } else {
    sim.lowLiftT = 0;
    sim.sinkCause = null;
  }
  // 4. Overpowered dive (single-line).
  if (sim.diving && !sim.diveCause) sim.diveCause = sim.w.inZone ? 'turbulence' : 'too-much-wind';
  // 5. Ground contact.
  if (sim.h > 0.2 || sim.grace > 0) return;
  if (sim.k.lines === 2) {
    // A fast hit is about steering, whatever the wind; a slow one is a landing or a sink.
    const impact = sim.v + 2 * (1 - sim.lift);
    if (impact >= 3) return crash(sim, sim.t - sim.lastHardSteer < 0.7 ? 'oversteer' : 'power-zone');
    if (sim.sinkCause) return crash(sim, sim.sinkCause);
    if (sim.cosA < 0.3) return crash(sim, null, 'landed');
    return crash(sim, sinkReason(sim, minEff));
  }
  crash(sim, sim.diveCause ?? sim.sinkCause ?? sinkReason(sim, minEff));
}

// Lull = it was flying well moments ago and the wind fell away; otherwise there just wasn't enough.
const sinkReason = (sim, minEff) => (sim.w.inZone ? 'turbulence' : sim.peakVa > 1.2 * minEff && sim.peakVa > 1.5 * sim.Va ? 'lull' : 'too-little-wind');

function crash(sim, cause, mode = 'crashed') {
  sim.mode = mode;
  sim.cause = cause;
  sim.G = 0;
}

/** Point on the straight hand→kite line where it crosses depth z, or null if it doesn't. */
function lineAtZ(pos, flyer, z) {
  const s = (z - flyer.z) / (pos.z - flyer.z);
  if (!(s > 0 && s <= 1)) return null;
  return { x: flyer.x + s * (pos.x - flyer.x), y: HAND + s * (pos.y - HAND) };
}

/** 'tree' | 'power-line' | null — the kite or its line has come down on an obstacle. */
export function obstacleHit(pos, flyer, world) {
  for (const tr of world.trees ?? []) {
    if (pos.y < tr.h && Math.hypot(pos.x - tr.x, pos.z - tr.z) < tr.r) return 'tree';
    const c = lineAtZ(pos, flyer, tr.z);
    if (c && c.y < tr.h && Math.abs(c.x - tr.x) < tr.r) return 'tree';
  }
  const pl = world.powerLine;
  const c = pl && lineAtZ(pos, flyer, pl.z);
  if (c && c.y < pl.h) return 'power-line';
  return null;
}

function drift(sim, dt) {
  // Snapped kite tumbles away downwind.
  sim.w = windAt(sim.t, sim.pos, sim.wind, sim.world);
  if (sim.pos.y <= 0.2) return sim;
  sim.pos.z += sim.w.speed * 0.6 * Math.cos(sim.w.dir) * dt;
  sim.pos.x += sim.w.speed * 0.6 * Math.sin(sim.w.dir) * dt;
  sim.pos.y = Math.max(0.2, sim.pos.y - 1.2 * dt);
  sim.roll += 3 * dt;
  return sim;
}

function updatePos(sim) {
  const { flyer, L } = sim;
  if (sim.k.lines === 2) {
    sim.pos = { x: flyer.x + L * sim.p.x, y: HAND + L * sim.p.y, z: flyer.z + L * sim.p.z };
  } else {
    const c = Math.cos(sim.theta);
    sim.pos = { x: flyer.x + L * c * Math.sin(sim.phi), y: HAND + L * Math.sin(sim.theta), z: flyer.z + L * c * Math.cos(sim.phi) };
  }
  sim.h = sim.pos.y;
}

/**
 * Good single-line technique as an input: pull in when the kite sags (adds apparent wind),
 * let line out while it pulls and climbs (AKA). Used by tests and story demos.
 */
export function autopilot(sim, targetL = 60) {
  if (sim.k.lines === 2 || sim.mode !== 'flying') return { reel: 0 };
  if (sim.lift < 0.6 && sim.L > 4) return { reel: 1 };
  if (sim.lift > 0.8 && sim.L < targetL - 0.5) return { reel: -1 };
  if (sim.L > targetL + 0.5) return { reel: 1 };
  return { reel: 0 };
}

/** Advance with a fixed 1/120 s step; frameDt is clamped so a stalled tab can't explode it. */
export function advance(sim, input, frameDt, acc = { t: 0 }) {
  const DT = 1 / 120;
  acc.t = Math.min(acc.t + Math.min(frameDt, 0.1), DT * 12);
  while (acc.t >= DT) {
    step(sim, input, DT);
    acc.t -= DT;
  }
  return acc;
}

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const scale = (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s });
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = (a) => scale(a, 1 / Math.hypot(a.x, a.y, a.z));
const tangentUp = (p) => norm(sub({ x: 0, y: 1, z: 0 }, scale(p, p.y)));
