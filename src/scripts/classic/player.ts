import { advance } from '~/sim/physics';
import type { GroundPoint, Sim, SimInput } from '~/sim/types';

import { holdInput } from '../simulator/holds';
import type { Held } from '../simulator/holds';
import { helperInput, startDemo } from './demos';
import type { Demo } from './demos';

const RELAUNCH_DELAY = 4;
/** Line length, in metres, at which a kite being reeled in is back in the hand. */
const IN_HAND = 4.2;

interface Events {
  onStart: () => void;
  onEnd: (sim: Sim) => void;
  onLanded: () => void;
}

/** Plays one demo flight at a time: helper, script and reader input, relaunching when a flight ends. */
export function createPlayer(held: Held, { onStart, onEnd, onLanded }: Events) {
  let demo: Demo;
  let sim: Sim;
  let helperAt: GroundPoint | null = null;
  let targetL = 60;
  let lastMode: Sim['mode'] = 'ground';
  let clock = 0;
  let relaunchAt = 0;
  let landing = false;
  const acc = { t: 0 };

  function play(next: Demo) {
    demo = next;
    sim = startDemo(next);
    acc.t = 0;
    targetL = next.autoL ?? next.L ?? 60;
    relaunchAt = 0;
    lastMode = sim.mode;
    helperAt = next.helper ? { x: sim.pos.x + 0.7, z: sim.pos.z + 0.6 } : null;
    landing = false;
    onStart();
  }

  function input(): SimInput {
    const helped = sim.mode === 'flying' && demo.drive !== 'none' ? helperInput(sim, targetL) : {};
    const result = { ...helped, ...demo.script?.(sim.t) };
    const user = holdInput(held);
    if (user.reel || user.pump) {
      result.reel = user.reel;
      result.pump = user.pump;
      targetL = sim.L; // after you take over, the helper only rescues a sagging kite
    }
    if (user.steer) {
      result.steer = user.steer;
    }
    return result;
  }

  return {
    play,
    get sim() {
      return sim;
    },
    /** The person holding the kite, for the first moments of a long-line launch. */
    get helperAt() {
      return sim.t < 1.2 ? helperAt : null;
    },
    /** Reel the kite all the way in, launching it first if it isn't flying. */
    land(fallback: Demo) {
      if (sim.mode !== 'flying') {
        play(fallback);
      }
      targetL = 3;
      landing = true;
    },
    update(dt: number, now: number) {
      clock = now;
      advance(sim, input(), dt, acc);
      if (sim.mode !== lastMode && sim.mode !== 'flying' && sim.mode !== 'ground') {
        demo.onEnd?.(sim);
        onEnd(sim);
        if (demo.relaunch !== false) {
          relaunchAt = clock + RELAUNCH_DELAY;
        }
      }
      lastMode = sim.mode;
      if (relaunchAt && clock > relaunchAt) {
        play(demo);
      }
      if (landing && sim.mode === 'flying' && sim.L <= IN_HAND) {
        sim.mode = 'ground';
        landing = false;
        onLanded();
      }
    },
  };
}
