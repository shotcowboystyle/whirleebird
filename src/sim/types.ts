import type { CrashCause } from '~/data/crashes';
import type { DualLineKite, KiteId, SingleLineKite } from '~/data/kites';
import type { GustEvent } from '~/data/wind';
import type { World } from '~/data/world';
import type { Vec3 } from '~/lib/vec3';

export interface Wind {
  /** m/s */
  mean: number;
  g: number;
  shift: number;
  events: GustEvent[];
  ph1: number[];
  ph2: number[];
  ph3: number[];
}

/** The wind at one point: speed in m/s, direction in radians about y, turbulence 0 to 0.8. */
export interface WindSample {
  speed: number;
  dir: number;
  I: number;
  inZone: boolean;
}

export interface SimInput {
  /** -1 (let out) to 1 (take in). */
  reel?: number;
  pump?: boolean;
  /** -1 (left) to 1 (right). */
  steer?: number;
}

export type LaunchMethod = 'hand' | 'long';

export type SimMode = 'ground' | 'flying' | 'crashed' | 'snapped' | 'landed';

export interface GroundPoint {
  x: number;
  z: number;
}

interface SimBase {
  kiteId: KiteId;
  world: World;
  flyer: GroundPoint;
  seed: number;
  wind: Wind;
  tail: number;
  /** Tow point: -1 (toward the tail) to 1 (toward the nose). */
  tow: number;
  unequal: boolean;
  /** Line available and line out, in metres. */
  lineLength: number;
  L: number;
  t: number;
  mode: SimMode;
  cause: CrashCause | null;
  /** Single-line: line elevation, sideways swing and its speed. */
  theta: number;
  phi: number;
  phiV: number;
  roll: number;
  diving: boolean;
  /** Dual-line: airspeed and accumulated line twist. */
  v: number;
  twist: number;
  lastHardSteer: number;
  /** Cosine of the angle from the centre of the wind window. */
  cosA: number;
  lift: number;
  over: number;
  /** Apparent wind in m/s. */
  Va: number;
  /** Line tension, 1 = breaking point. */
  G: number;
  h: number;
  peakVa: number;
  lowLiftT: number;
  snapT: number;
  pumpT: number;
  pumpHeld: boolean;
  grace: number;
  sinkCause: CrashCause | null;
  diveCause: CrashCause | null;
  pos: Vec3;
  w: WindSample;
}

export interface SingleLineSim extends SimBase {
  k: SingleLineKite;
  p: null;
  u: null;
}

export interface DualLineSim extends SimBase {
  k: DualLineKite;
  /** Unit vectors: where the kite is, seen from the hands, and where its nose points. */
  p: Vec3;
  u: Vec3;
}

export type Sim = SingleLineSim | DualLineSim;

export const isDualLine = (sim: Sim): sim is DualLineSim => sim.k.lines === 2;
