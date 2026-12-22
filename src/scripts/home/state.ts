import type { AnatomyPart } from '~/data/anatomy';
import type { CrashCause } from '~/data/crashes';
import { isKiteId } from '~/data/kites';
import type { KiteId } from '~/data/kites';
import type { PatternId } from '~/data/wind';
import type { SpotId } from '~/data/world';

import { CHAPTERS } from './chapters';
import type { LaunchId, ManeuverId } from './chapters/options';
import { isSailId } from './sails';
import type { SailId } from './sails';
import { loadChoice } from './storage';

export interface HomeState {
  /** The reader's choices. */
  kite: KiteId;
  sail: SailId;
  part: AnatomyPart | null;
  wind: number;
  spot: SpotId;
  launch: LaunchId;
  /** Line let out, 0 to 4, and its smoothed value. */
  line: number;
  lineS: number;
  pattern: PatternId;
  maneuver: ManeuverId;
  crash: CrashCause;
  /** Smoothed turn of the kite in the anatomy chapter. */
  spin: number;
  /** Half the height of the kite on stage. */
  halfH: number;
}

export type RangeKey = 'wind';
export type ChoiceKey = 'launch' | 'pattern' | 'maneuver' | 'crash';

export const state: HomeState = {
  kite: loadChoice('kite', isKiteId, 'diamond'),
  sail: loadChoice('sail', isSailId, 'coral'),
  part: null,
  wind: 10,
  spot: 'A',
  launch: 'hand',
  line: 2,
  lineS: 2,
  pattern: 'gentle',
  maneuver: 'eight',
  crash: 'too-little-wind',
  spin: 0,
  halfH: 0.85,
};

export const LAST = CHAPTERS.length - 1;

/** -1 until the first chapter opens. */
let index = -1;
export const chapterIndex = () => index;
export const setChapterIndex = (i: number) => {
  index = i;
};
export const chapter = () => CHAPTERS[index];

/** The kite on stage: some chapters only make sense with one kite. */
export const kiteOnStage = () => chapter().forceKite ?? state.kite;
