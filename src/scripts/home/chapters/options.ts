// The choices offered by the Launch and Steer chapters.
import { cite } from './copy';

export type LaunchId = 'hand' | 'long' | 'solo' | 'strong' | 'dual';
export type ManeuverId = 'turn' | 'loop' | 'eight' | 'land';

interface LaunchOption {
  name: string;
  line: string;
  /** Seconds before the kite rises, and how long it takes. */
  delay: number;
  dur: number;
  /** Starting pitch in radians. */
  rx0: number;
  /** Wobble on the way up. */
  wobble?: boolean;
}

export const LAUNCH: Record<LaunchId, LaunchOption> = {
  hand: {
    name: 'From the hand',
    delay: 0.6,
    dur: 3.2,
    rx0: 0.15,
    line: `<b>From the hand</b>, in moderate wind: back to the wind, hold the kite up by the bridle point and let line out steadily as it drifts away. ${cite('AKA · AKA web · Prof. Kite')}`,
  },
  long: {
    name: 'Long-line',
    delay: 0.4,
    dur: 2.2,
    rx0: 0.1,
    line: `<b>Long-line</b>, in light wind: a helper holds the kite up at the end of 100–200 ft of line and lets go on your signal, never throwing it. Pull in hand over hand. ${cite('AKA')}`,
  },
  solo: {
    name: 'Solo',
    delay: 1.4,
    dur: 2.6,
    rx0: -0.25,
    line: `<b>Solo:</b> prop the kite nose-up against a bush, post or wall, walk out about 50 ft, wait for a gust, then pull firmly while walking backward. ${cite('AKA web · Ranger Rick')}`,
  },
  strong: {
    name: 'Strong wind',
    delay: 0.5,
    dur: 1.9,
    rx0: 0.1,
    wobble: true,
    line: `<b>Strong wind:</b> launch from the hand, wear gloves and anchor big kites. Watch for spinning, looping or diving as it climbs. ${cite('AKA')}`,
  },
  dual: {
    name: 'Dual-line',
    delay: 0.6,
    dur: 1.8,
    rx0: 0.1,
    line: `<b>Dual-line:</b> lay out both lines at exactly the same length, at least 60–100 ft. Check behind you, then step backward with both handles pulled to your sides. ${cite('AKA web · Prof. Kite · Kite Guys')}`,
  },
};

export const MANEUVER: Record<ManeuverId, { name: string; line: string }> = {
  turn: {
    name: 'Turn',
    line: `<q>Pull your right hand back and the right side of the kite tilts toward you, catches more wind, and turns right.</q> ${cite('Kite Guys')}`,
  },
  loop: {
    name: 'Loop',
    line: `Hold one hand back and the kite loops until you even your hands out. ${cite('Kite Guys')}`,
  },
  eight: {
    name: 'Figure-8',
    line: `A figure-eight is a turn one way, then the other. Fly loops instead of spinning circles, and keep the kite downwind while you learn. ${cite('AKA web')}`,
  },
  land: {
    name: 'Land at the edge',
    line: `To land, steer to the far left or right edge until the kite runs out of power, then walk toward it and let it settle. ${cite('Kite Guys')}`,
  },
};
