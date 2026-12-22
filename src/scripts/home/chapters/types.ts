import type { KiteId } from '~/data/kites';

import type { ChoiceKey, HomeState, RangeKey } from '../state';
import type { Pose } from './poses';

export interface RangeControl {
  type: 'range';
  key: RangeKey;
  label: string;
  min: number;
  max: number;
  unit: string;
}

export interface ChoiceControl {
  type: 'choice';
  key: ChoiceKey;
  label: string;
  /** [value, name] */
  options: [string, string][];
  /** Restart the kite's movement after a pick. */
  replay?: boolean;
}

export interface ButtonsControl {
  type: 'buttons';
  buttons: { name: string; act: 'replay' | ((s: HomeState) => void) }[];
  link?: { name: string; href: string };
}

/** 'parts' and 'spots' are drawn on the stage; the others go in the text panel. */
type Control = RangeControl | ChoiceControl | ButtonsControl | { type: 'parts' } | { type: 'spots' };

/** Camera framing: angles in radians, height, distance factor, sideways shift as a fraction of the stage. */
export interface Framing {
  yaw: number;
  pitch: number;
  y: number;
  zoom: number;
  shift: number;
}

export interface Chapter {
  /** Also the URL hash. */
  id: string;
  /** Short name for the chapter rail. */
  rail: string;
  title: string;
  /** Replaces "Chapter n of 12". */
  label?: string;
  note?: string;
  /** Primary and secondary line, as HTML. */
  lines: (s: HomeState) => string[];
  control?: Control;
  /** Units for the Details layer, as HTML; a unit starting with '#' is a heading. */
  details?: string[] | ((s: HomeState) => string[]);
  cam: Partial<Framing>;
  /** Kite pose t seconds after the chapter opened; dt is 0 with reduced motion. */
  pose: (t: number, s: HomeState, dt: number) => Pose;
  /** With reduced motion, the moment of the movement to show. */
  still?: number;
  /** Only this kite can be shown. */
  forceKite?: KiteId;
  floor?: boolean;
  line?: 'fly' | 'stub' | 'floor' | 'dual' | 'twist';
  /** How hard the wind pulls the tail, 1 by default. */
  tailWind?: number;
  /** Wind speed, in mph, for the wind streaks. */
  streaks?: (s: HomeState, t: number) => number;
}
