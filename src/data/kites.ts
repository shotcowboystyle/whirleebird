export type KiteId = 'diamond' | 'delta' | 'sled' | 'box' | 'parafoil' | 'sport';

interface KiteBase {
  name: string;
  /** Flyable wind in mph, from the sources. */
  min: number;
  max: number;
  range: string;
  src: string;
  /** 1 (hard) to 5 (easy). */
  beginner: number;
  character: string;
  blurb: string;
  /** Base damping. */
  stab: number;
  size: number;
  /** Default tail, in kite lengths. */
  tail: number;
}

export interface SingleLineKite extends KiteBase {
  lines: 1;
  /** Steady line angle in radians. */
  thetaMax: number;
  /** Fall speed in m/s when lift fails (box kites "sink fast", AKA). */
  sink: number;
}

export interface DualLineKite extends KiteBase {
  lines: 2;
  /** Lift-to-drag ratio: how much faster than the wind it flies. */
  LD: number;
  /** Radians per second at full steer. */
  turnRate: number;
}

export type Kite = SingleLineKite | DualLineKite;

export const KITES = {
  diamond: {
    name: 'Diamond / Eddy',
    lines: 1,
    min: 6,
    max: 15,
    src: 'Prof. Kite · WindUp',
    range: '6–15 mph (light diamonds 4–12)',
    beginner: 5,
    character: 'Classic and simple. Flat diamonds need a tail; the bowed Eddy seldom does.',
    blurb: 'Two crossed spars and a four-sided sail. William Eddy made the tailless bowed version in the early 1900s.',
    thetaMax: 0.95,
    stab: 0.1,
    sink: 5,
    size: 0.9,
    tail: 4,
  },
  delta: {
    name: 'Delta',
    lines: 1,
    min: 6,
    max: 15,
    src: 'Prof. Kite · WindUp · AKA',
    range: '6–15 mph (big light-wind deltas 4–12)',
    beginner: 5,
    character: 'Easy to launch, very stable, flies high. Its sail flexes with the gusts.',
    blurb: 'A triangle with a keel instead of a bridle. The AKA guide says it was "invented by NASA".',
    thetaMax: 1.08,
    stab: 0.3,
    sink: 4,
    size: 1.6,
    tail: 0,
  },
  sled: {
    name: 'Sled',
    lines: 1,
    min: 8,
    max: 18,
    src: 'WindUp · AKA',
    range: '8–18 mph',
    beginner: 4,
    character: 'Soft, forgiving family kite. Air fills it like a sail; no cross spar.',
    blurb: 'William Allison, early 1950s — named after the "Flexible Flier" snow sled.',
    thetaMax: 0.9,
    stab: 0.25,
    sink: 5,
    size: 1,
    tail: 0,
  },
  box: {
    name: 'Box / cellular',
    lines: 1,
    min: 8,
    max: 25,
    src: 'Prof. Kite · WindUp · Kitty Hawk Kites',
    range: '8–25 mph (best 13–24)',
    beginner: 3,
    character: 'Rock-solid in higher winds. Heavy for its size, so it sinks fast when the wind drops.',
    blurb: 'Cells of sail on a 3D frame — the Hargrave and Cody kites are classic cellular designs.',
    thetaMax: 0.8,
    stab: 0.4,
    sink: 8,
    size: 1.1,
    tail: 0,
  },
  parafoil: {
    name: 'Parafoil',
    lines: 1,
    min: 8,
    max: 25,
    src: 'Prof. Kite · Kitty Hawk Kites',
    range: '8–25 mph',
    beginner: 4,
    character: 'No frame — fabric cells inflate into a wing. Packs small, often flown with a tail.',
    blurb:
      'Based on the inflating-cell principle Domina Jalbert invented in 1964. "Nothing to break, nothing to snap."',
    thetaMax: 0.9,
    stab: 0.3,
    sink: 5,
    size: 1.4,
    tail: 1,
  },
  sport: {
    name: 'Dual-line sport delta',
    lines: 2,
    min: 8,
    max: 24,
    src: 'WindUp · Kite Guys',
    range: '8–24 mph (demanding above 18)',
    beginner: 3,
    character: 'Goes where you tell it. Pull a hand back to turn, hold it back to loop.',
    blurb: 'A framed stunt delta, "like a miniature hang glider". Flown on two equal-length lines.',
    LD: 3,
    turnRate: 2.6,
    stab: 0,
    size: 2,
    tail: 0,
  },
} satisfies Record<KiteId, Kite>;

export const isKiteId = (id: string): id is KiteId => id in KITES;
