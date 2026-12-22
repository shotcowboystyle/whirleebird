// How the kite moves in each chapter. Stage space: the kite is about 1.7 units across, +Y up,
// the camera sits on +Z, wind blows toward −Z.
import type { CrashCause } from '~/data/crashes';
import { TAU, lerp, smoothstep } from '~/lib/math';

import type { HomeState } from '../state';

/** Position, rotation in radians (rx tilts, ry turns, rz rolls) and scale. Missing values are neutral. */
export interface Pose {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  k?: number;
}

export const FLOOR = -1.25;
/** Pitch of a kite lying on its back, and its height there. */
export const FLAT = -1.32;
export const REST = FLOOR + 0.1;

export const ease = (x: number) => smoothstep(0, 1, x);

/** Steady flight: a slow sway around a nose-into-the-wind attitude. */
export const fly = (t: number, amp = 1) => ({
  x: 0.14 * Math.sin(0.7 * t) * amp,
  y: 0.1 + 0.08 * Math.sin(1.1 * t + 1) * amp,
  rx: 0.38,
  ry: 0.12 * Math.sin(0.5 * t) * amp,
  rz: 0.09 * Math.sin(0.7 * t + 0.6) * amp,
});
/** Too little wind: nose up, sagging tail-first. */
export const sag = (t: number): Pose => ({
  x: 0.05 * Math.sin(0.5 * t),
  y: -0.55 - 0.2 * Math.sin(0.8 * t) ** 2,
  rx: 0.06,
  rz: 0.05 * Math.sin(0.6 * t),
});
export const shake = (t: number, k: number): Pose => ({
  rz: k * (0.3 * Math.sin(5.1 * t) + 0.2 * Math.sin(8.3 * t)),
  x: k * 0.22 * Math.sin(2.3 * t),
  ry: k * 0.3 * Math.sin(3.1 * t),
});
export const addPose = (a: Pose, b: Pose): Pose => {
  const sum = { ...a };
  for (const [k, v] of Object.entries(b) as [keyof Pose, number][]) {
    sum[k] = (sum[k] ?? 0) + v;
  }
  return sum;
};

const CRASH_STYLE: Partial<Record<CrashCause, 'sink' | 'tumble'>> = {
  'too-little-wind': 'sink',
  lull: 'sink',
  'line-snapped': 'tumble',
}; // everything else dives

export function crashPose(t: number, s: HomeState): Pose {
  const style = CRASH_STYLE[s.crash] ?? 'dive';
  const T0 = 1.4;
  const flying = fly(t, t < T0 ? 1 : 0);
  const base = { ...flying, y: flying.y + 0.25 };
  if (t < T0) {
    return { ...base, k: 0.85 };
  }
  const u = t - T0;
  if (style === 'sink') {
    const p = ease(u / (s.crash === 'lull' ? 2 : 3.2));
    const q = ease((u - (s.crash === 'lull' ? 2 : 3.2)) / 0.7);
    return {
      x: 0.1 * Math.sin(1.4 * u) * (1 - p),
      y: lerp(base.y, lerp(FLOOR + s.halfH * 0.85, REST, q), p),
      rx: lerp(lerp(0.38, 0.02, p), FLAT, q),
      ry: 0.3 * q,
      k: 0.85,
    };
  }
  if (style === 'tumble') {
    const p = ease(u / 3.6);
    const q = ease((u - 3.4) / 0.6);
    return {
      x: lerp(0, 0.7, p),
      y: lerp(base.y + 0.5 * Math.sin(Math.PI * Math.min(1, u / 1.6)) * (1 - p), REST, p),
      z: lerp(0, -2.6, p),
      rx: lerp(0.38 + 5 * p, FLAT, q),
      ry: 2.2 * p,
      rz: 1.5 * Math.sin(2 * u) * (1 - p),
      k: 0.85,
    };
  }
  const p = Math.min(1, u / 1.25) ** 2;
  const b = Math.max(0, u - 1.25);
  const q = ease(b / 0.5);
  return {
    x: 0.35 * Math.sin(3 * u) * (1 - p),
    y: lerp(base.y, REST, p) + 0.34 * Math.abs(Math.sin(6.5 * b)) * Math.exp(-3.2 * b),
    rx: lerp(0.38, FLAT, q),
    ry: 0.4 * q,
    rz: TAU * 1.5 * p,
    k: 0.85,
  };
}

export function steerPose(t: number, s: HomeState): Pose {
  const m = s.maneuver;
  const o = { y: 0.3, rx: 0.28, k: 0.62 };
  if (m === 'turn') {
    return { ...o, x: 1.05 * Math.sin(0.8 * t), y: 0.3 + 0.14 * Math.sin(1.6 * t), rz: -0.75 * Math.cos(0.8 * t) };
  }
  if (m === 'loop') {
    const a = Math.PI / 2 - 1.5 * t;
    return { ...o, x: 0.72 * Math.cos(a), y: 0.2 + 0.72 * Math.sin(a), rz: a - Math.PI };
  }
  if (m === 'eight') {
    const w = 0.85;
    return {
      ...o,
      x: 1.1 * Math.sin(w * t),
      y: 0.25 + 0.48 * Math.sin(2 * w * t),
      rz: Math.atan2(0.96 * Math.cos(2 * w * t), 1.1 * Math.cos(w * t)) - Math.PI / 2,
    };
  }
  const p = ease((t - 0.6) / 4.2);
  const q = ease((t - 4.4) / 1.4);
  return {
    ...o,
    x: lerp(0, 1.55, p),
    y: lerp(0.4, FLOOR + s.halfH * 0.62 + 0.02, p),
    rz: lerp(-1.25 * ease(t / 0.8), 0, q),
    rx: lerp(0.28, 0.1, q),
  };
}
