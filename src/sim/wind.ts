import type { WindPattern } from '~/data/wind';
import { WORLD } from '~/data/world';
import type { World } from '~/data/world';
import { mph } from '~/lib/units';
import type { Vec3 } from '~/lib/vec3';

import { mulberry32 } from './random';
import type { Wind, WindSample } from './types';

const F_GUST = [0.05, 0.13, 0.31, 0.71];
const F_DIR = [0.015, 0.04, 0.09, 0.17];
export const F_SWING = [0.29, 0.67, 1.13, 1.91];

// Sum of 4 sines, roughly in [-1, 1].
export const noise = (t: number, f: number[], ph: number[]) =>
  Math.max(
    -1,
    Math.min(
      1,
      (Math.sin(6.2832 * f[0] * t + ph[0]) +
        Math.sin(6.2832 * f[1] * t + ph[1]) +
        Math.sin(6.2832 * f[2] * t + ph[2]) +
        Math.sin(6.2832 * f[3] * t + ph[3])) /
        2.2
    )
  );

export function createWind(pattern: WindPattern, seed = 1): Wind {
  const r = mulberry32(seed);
  const ph = () => [0, 0, 0, 0].map(() => r() * 6.2832);
  return {
    mean: mph(pattern.mean),
    g: pattern.g ?? 0,
    shift: pattern.shift ?? 0,
    events: pattern.events ?? [],
    ph1: ph(),
    ph2: ph(),
    ph3: ph(),
  };
}

/** Wind at world position {x, y, z}: speed (m/s), dir (rad about y), I (turbulence 0..0.8), inZone. */
export function windAt(t: number, pos: Vec3, wind: Wind, world: World = WORLD): WindSample {
  let mult = 1;
  for (const e of wind.events) {
    if (t >= e.t && t < e.t + e.dur) {
      ({ mult } = e);
    }
  }
  const ref = wind.mean * Math.max(0, 1 + wind.g * noise(t, F_GUST, wind.ph1)) * mult;
  // Wind gradient: pattern speed is what a kite meets at a typical 30 m; weaker near the ground.
  let speed = ref * (Math.max(pos.y, 3) / 30) ** (1 / 12);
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
