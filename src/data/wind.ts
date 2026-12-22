import type { KiteId } from './kites';

interface BeaufortRow {
  force: number;
  name: string;
  /** Inclusive range in mph. */
  mph: [number, number];
  sign: string;
  verdict: 'too little' | 'yes' | 'too much';
  note: string;
}

/** AKA wind table and WindUp chart. */
export const BEAUFORT: BeaufortRow[] = [
  {
    force: 0,
    name: 'Calm',
    mph: [0, 1],
    sign: 'Smoke rises straight up',
    verdict: 'too little',
    note: "Won't fly. Eat lunch, then try again.",
  },
  {
    force: 1,
    name: 'Light air',
    mph: [1, 3],
    sign: 'Smoke drifts',
    verdict: 'too little',
    note: 'Specialist light-wind kites only.',
  },
  {
    force: 2,
    name: 'Light breeze',
    mph: [4, 7],
    sign: 'Leaves rustle',
    verdict: 'yes',
    note: 'Marginal — light deltas and diamonds.',
  },
  {
    force: 3,
    name: 'Gentle breeze',
    mph: [8, 12],
    sign: 'Leaves dance, a flag stands out',
    verdict: 'yes',
    note: 'Ideal. Easy launches.',
  },
  {
    force: 4,
    name: 'Moderate breeze',
    mph: [13, 18],
    sign: 'Small branches toss, dust flies',
    verdict: 'yes',
    note: 'Ideal to lively — hold on.',
  },
  {
    force: 5,
    name: 'Fresh breeze',
    mph: [19, 24],
    sign: 'Small trees sway',
    verdict: 'too much',
    note: 'Sturdy single-line kites only; lines strain.',
  },
  {
    force: 6,
    name: 'Strong breeze',
    mph: [25, 31],
    sign: 'Large branches sway',
    verdict: 'too much',
    note: 'Pack up the family kites.',
  },
  { force: 7, name: 'Near gale', mph: [32, 99], sign: 'Whole trees move', verdict: 'too much', note: 'Stay home.' },
];

export const beaufortFor = (mph: number): BeaufortRow => BEAUFORT.findLast((row) => mph >= row.mph[0]) ?? BEAUFORT[0];

export interface GustEvent {
  /** Start and duration in seconds. */
  t: number;
  dur: number;
  /** Multiplies the wind speed while it lasts. */
  mult: number;
}

export interface WindPattern {
  /** mph at about 30 m flying height. */
  mean: number;
  /** Gustiness, 0 to 1. */
  g?: number;
  /** Direction swing in radians. */
  shift?: number;
  events?: GustEvent[];
}

export type PatternId = 'calm' | 'light' | 'gentle' | 'moderate' | 'strong' | 'gusty' | 'turbulent' | 'shifting';

interface NamedPattern extends WindPattern {
  name: string;
  g: number;
  shift: number;
  /** Demo kite and its setup. */
  kite: KiteId;
  tail?: number;
  tow?: number;
  nearTrees?: boolean;
  tips: string[];
}

export const PATTERNS: Record<PatternId, NamedPattern> = {
  calm: {
    name: 'Calm',
    mean: 2,
    g: 0.3,
    shift: 0.3,
    kite: 'delta',
    tips: [
      'Smoke rises or barely drifts: too little wind for most kites.',
      '"Eat lunch then try again" — or fly a no-wind toy.',
      'Dawn and dusk winds are often light and variable.',
    ],
  },
  light: {
    name: 'Light breeze',
    mean: 6,
    g: 0.2,
    shift: 0.15,
    kite: 'delta',
    tail: 0,
    tow: -1,
    tips: [
      'Choose a light kite with a big sail: delta or light diamond.',
      'Take the tail off and set the tow point lower (toward the tail).',
      'Use a long-line launch so the kite starts up where the wind is.',
      'Pump the line: sharp pulls with short pauses.',
    ],
  },
  gentle: {
    name: 'Gentle (ideal)',
    mean: 10,
    g: 0.12,
    shift: 0.1,
    kite: 'diamond',
    tips: [
      'Force 3: the sweet spot for almost every kite.',
      'Launch from the hand — no running needed.',
      'Let line out steadily; wind is stronger and smoother higher up.',
    ],
  },
  moderate: {
    name: 'Moderate',
    mean: 15,
    g: 0.15,
    shift: 0.1,
    kite: 'sled',
    tips: [
      'Force 4: "ideal to lively — hold on".',
      'Sport kites shine here.',
      'Wear gloves; line can burn running through your fingers.',
    ],
  },
  strong: {
    name: 'Fresh / strong',
    mean: 21,
    g: 0.18,
    shift: 0.1,
    kite: 'box',
    tail: 0,
    tow: 1,
    tips: [
      'Fly a box kite or parafoil; pack family kites away at 25 mph.',
      'Add a longer tail and move the tow point higher (toward the nose) ¼–½" at a time.',
      'Anchor big kites, wear gloves, launch from the hand.',
      'If the kite dives hard or pulls you off balance, wind in and land.',
    ],
  },
  gusty: {
    name: 'Gusty',
    mean: 13,
    g: 0.75,
    shift: 0.15,
    kite: 'delta',
    tips: [
      '"A steady 15 mph with 30 mph gusts is a strong day."',
      'Changes in speed are worse than changes in direction.',
      'A gust can snap a line; a lull can drop the kite onto a road, a tree or water.',
      'Keep the kite well clear of hazards so a lull has somewhere safe to land it.',
    ],
  },
  turbulent: {
    name: 'Turbulent (near trees)',
    mean: 12,
    g: 0.25,
    shift: 0.2,
    kite: 'diamond',
    nearTrees: true,
    tips: [
      'Trees, hills and buildings stir up turbulence up to 7× their height downwind.',
      'Move upwind — away from the obstacle — or use a long-line launch to get above it.',
      'Even your own body can block the wind at launch.',
    ],
  },
  shifting: {
    name: 'Shifting direction',
    mean: 11,
    g: 0.15,
    shift: 0.7,
    kite: 'delta',
    tips: [
      'Watch flags, smoke and other kites for direction changes.',
      'Wind can swing 180° — keep the whole arc around you clear.',
      'Keep your line shorter than the distance to the nearest obstacle.',
    ],
  },
};
