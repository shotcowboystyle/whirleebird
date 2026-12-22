// The scripted flights behind the classic guide's chapters: what flies, in which wind, and who steers.
import type { CrashCause } from '~/data/crashes';
import { KITES } from '~/data/kites';
import type { KiteId } from '~/data/kites';
import { PATTERNS } from '~/data/wind';
import type { GustEvent, PatternId, WindPattern } from '~/data/wind';
import { WORLD, spotById } from '~/data/world';
import type { SpotId } from '~/data/world';
import { clamp } from '~/lib/math';
import { cross, dot } from '~/lib/vec3';
import { autopilot, createSim, launch } from '~/sim/physics';
import { isDualLine } from '~/sim/types';
import type { DualLineSim, GroundPoint, LaunchMethod, Sim, SimInput } from '~/sim/types';

type Heading = 'up' | 'down' | 'left' | 'right';

export interface Demo {
  kite: KiteId;
  pattern: WindPattern;
  seed?: number;
  tail?: number;
  tow?: number;
  /** Line length in metres. */
  L?: number;
  /** Line length the helper flies to; defaults to L. */
  autoL?: number;
  flyer?: GroundPoint;
  unequal?: boolean;
  /** Start in steady flight (default), with a launch, or lying on the grass. */
  start?: 'airborne' | 'launch' | 'ground';
  method?: LaunchMethod;
  /** Starting elevation in radians, and direction for dual-line kites. */
  el?: number;
  heading?: Heading;
  /** Show a second person holding the kite at launch. */
  helper?: boolean;
  /** 'none': nobody corrects the flight. */
  drive?: 'none';
  /** Input that overrides the helper at time t; null hands control back. */
  script?: (t: number) => SimInput | null;
  /** false: don't start again after it ends. */
  relaunch?: boolean;
  onEnd?: (sim: Sim) => void;
}

export const steady = (mean: number, extra: Partial<WindPattern> = {}): WindPattern => ({
  mean,
  g: 0.06,
  shift: 0.04,
  ...extra,
});

/** Seconds for one full loop at full steer. */
const LOOP = (2 * Math.PI) / KITES.sport.turnRate;
const NEAR_TREES = { x: 0, z: WORLD.treeLine.z + 3 * WORLD.treeLine.h };
const gust = (t: number, dur: number, mult: number): GustEvent => ({ t, dur, mult });

export type LaunchId = 'hand' | 'long' | 'solo' | 'strong' | 'dual';

export const LAUNCHES: Record<LaunchId, Demo> = {
  hand: { kite: 'diamond', tail: 4, pattern: steady(10), start: 'launch', method: 'hand' },
  long: { kite: 'delta', pattern: steady(6.5, { g: 0.1 }), start: 'launch', method: 'long', L: 45, helper: true },
  solo: { kite: 'delta', pattern: steady(6.5, { g: 0.1 }), start: 'launch', method: 'long', L: 45 },
  strong: { kite: 'box', pattern: steady(20, { g: 0.15 }), start: 'launch', method: 'hand' },
  dual: { kite: 'sport', pattern: steady(11), start: 'launch', L: 30 },
};

export type ManeuverId = 'free' | 'turn' | 'loop' | 'eight' | 'land';

/** Steering as [until this time, steer] steps; after the last step the helper takes over. */
const steps =
  (...list: [number, number][]) =>
  (t: number): SimInput | null => {
    const now = list.find(([until]) => t < until);
    return now ? { steer: now[1] } : null;
  };

function figureEight(t: number): SimInput | null {
  if (t > 17) {
    return null;
  }
  if (t < 1) {
    return { steer: 0 };
  }
  const c = (t - 1) % (2 * LOOP + 1.4);
  if (c < LOOP) {
    return { steer: -1 };
  }
  return { steer: c >= LOOP + 0.7 && c < 2 * LOOP + 0.7 ? 1 : 0 };
}

const MANEUVERS: Record<ManeuverId, Partial<Demo>> = {
  free: { heading: 'up', el: 0.7 },
  turn: { heading: 'up', el: 0.45, script: steps([1, 0], [1.6, 1], [3.8, 0], [4.4, -1], [7, 0]) },
  loop: { heading: 'up', el: 0.65, script: steps([1, 0], [1 + LOOP, 1], [6, 0]) },
  eight: { heading: 'up', el: 0.7, script: figureEight },
  land: { heading: 'right', el: 0.32, drive: 'none', script: () => ({ steer: 0 }) },
};

export const maneuverDemo = (id: ManeuverId): Demo => ({
  kite: 'sport',
  pattern: steady(11),
  L: 30,
  ...MANEUVERS[id],
});

const holdLine = () => ({ reel: 0 });

export const CRASH_DEMOS: Record<CrashCause, Demo> = {
  'too-little-wind': { kite: 'delta', pattern: steady(3), L: 30, drive: 'none' },
  'too-much-wind': { kite: 'diamond', tail: 0, pattern: steady(21), L: 50 },
  lull: { kite: 'box', pattern: steady(14, { events: [gust(3, 2.5, 1.4), gust(5.5, 99, 0.25)] }), L: 50 },
  'line-snapped': { kite: 'delta', pattern: steady(12, { events: [gust(3, 3, 2.4)] }), L: 50 },
  turbulence: { kite: 'diamond', tail: 4, pattern: steady(10, { g: 0.25 }), flyer: NEAR_TREES, start: 'launch' },
  oversteer: {
    kite: 'sport',
    pattern: steady(13),
    L: 30,
    el: 0.25,
    heading: 'right',
    drive: 'none',
    script: (t) => ({ steer: t > 0.8 ? 1 : 0 }),
  },
  'power-zone': {
    kite: 'sport',
    pattern: steady(13),
    L: 30,
    el: 0.75,
    heading: 'down',
    drive: 'none',
    script: () => ({ steer: 0 }),
  },
  unequal: { kite: 'sport', pattern: steady(13), L: 30, el: 0.5, heading: 'up', unequal: true, drive: 'none' },
  tree: {
    kite: 'diamond',
    tail: 4,
    pattern: steady(10, { events: [gust(0.3, 99, 0.15)] }),
    L: 90,
    el: 0.35,
    script: holdLine,
  },
  'power-line': {
    kite: 'delta',
    pattern: steady(10, { events: [gust(0.3, 99, 0.15)] }),
    L: 170,
    el: 0.15,
    flyer: { x: 30, z: 0 },
    script: holdLine,
  },
};

export function patternDemo(id: PatternId): Demo {
  const p = PATTERNS[id];
  return {
    kite: p.kite,
    pattern: p,
    tail: p.tail,
    tow: p.tow,
    flyer: p.nearTrees ? NEAR_TREES : undefined,
    start: 'launch',
    method: id === 'light' ? 'long' : 'hand',
    L: 60,
    seed: 7,
  };
}

/** The wind drops out after 14 seconds, so the kite comes down on whatever is around. */
export function spotDemo(id: SpotId): Demo {
  const { x, z } = spotById(id);
  return {
    kite: 'delta',
    pattern: steady(10, { events: [gust(14, 99, 0.12)] }),
    flyer: { x, z },
    start: 'launch',
    L: 80,
    script: (t) => (t > 14 ? { reel: 0 } : null),
  };
}

/** Steer a dual-line kite gently back to "heading up" so it parks overhead between manoeuvres. */
function dualHold({ p, u }: DualLineSim): SimInput {
  const up = { x: -p.y * p.x, y: 1 - p.y * p.y, z: -p.y * p.z };
  const n = Math.hypot(up.x, up.y, up.z) || 1;
  const side = dot(up, cross(p, u)) / n;
  const along = dot(up, u) / n;
  return { steer: clamp(2.5 * side + (along < 0 ? Math.sign(side || 1) : 0), -1, 1) };
}

/** What a competent flyer would do now. */
export const helperInput = (sim: Sim, targetL: number): SimInput =>
  isDualLine(sim) ? dualHold(sim) : autopilot(sim, targetL);

/** Put a kite straight into steady flight for demos that start mid-air. */
function airborne(sim: Sim, el: number | undefined, heading: Heading) {
  launch(sim);
  sim.grace = 0.5;
  if (isDualLine(sim)) {
    const angle = el ?? 0.7;
    sim.p = { x: 0, y: Math.sin(angle), z: Math.cos(angle) };
    const up = { x: 0, y: Math.cos(angle), z: -Math.sin(angle) };
    sim.u = {
      up,
      down: { x: 0, y: -up.y, z: -up.z },
      right: { x: -1, y: 0, z: 0 },
      left: { x: 1, y: 0, z: 0 },
    }[heading];
    sim.v = 8;
  } else {
    sim.L = sim.lineLength;
    sim.theta = el ?? sim.k.thetaMax * 0.9;
  }
}

export function startDemo(demo: Demo): Sim {
  const { kite, pattern, seed = 3, tail, tow, L = 60, flyer, unequal, start = 'airborne', method, el } = demo;
  const sim = createSim({ kite, pattern, seed, tail, tow, lineLength: L, flyer, unequal });
  if (start === 'airborne') {
    airborne(sim, el, demo.heading ?? 'up');
  } else if (start === 'launch') {
    launch(sim, method);
  }
  return sim;
}
