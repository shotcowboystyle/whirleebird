import { CRASHES } from '~/data/crashes';
import type { CrashInfo } from '~/data/crashes';
import { beaufortFor } from '~/data/wind';
import { WORLD } from '~/data/world';
import { query } from '~/lib/dom';
import { FT, toMph } from '~/lib/units';
import { isDualLine } from '~/sim/types';
import type { Sim } from '~/sim/types';

const CLEAN_LANDING: CrashInfo = {
  title: 'Clean landing',
  what: 'You flew to the edge of the window until the kite ran out of power and let it settle.',
  fix: 'That is exactly how the pros land.',
  src: 'Kite Guys',
};

function zoneName(cosA: number) {
  if (cosA > 0.75) {
    return 'Power zone';
  }
  return cosA > 0.3 ? 'Mid window' : 'Edge';
}

/** Whole turns of line twist. */
export const twists = (sim: Sim) => Math.trunc(sim.twist / (2 * Math.PI));
export const altitude = (sim: Sim) => `${Math.max(0, Math.round(sim.pos.y * FT))} ft`;
export const lineOut = (sim: Sim) => `${Math.round(sim.L * FT)} ft`;
export const zone = (sim: Sim) => (sim.mode === 'flying' ? zoneName(sim.cosA) : '–');

function warning(sim: Sim) {
  if (sim.mode === 'ground') {
    return 'Press Launch to fly.';
  }
  if (sim.mode !== 'flying') {
    return '';
  }
  if (sim.G >= 0.7) {
    return 'Heavy pull: this could drag you off your feet.';
  }
  if (sim.pos.y * FT > WORLD.faaFeet) {
    return 'Above 500 ft: over the FAA limit.';
  }
  if (sim.w.inZone) {
    return 'Turbulence from the trees!';
  }
  if (sim.over > 0.05) {
    return 'Overpowered: add tail or move the tow point toward the nose.';
  }
  if (sim.lift < 0.4) {
    return 'Losing lift: take in line or pump.';
  }
  return '';
}

function tensionColor(tension: number) {
  if (tension > 0.9) {
    return 'var(--bad)';
  }
  return tension > 0.7 ? 'var(--warn)' : 'var(--good)';
}

export function createHud(root: HTMLElement) {
  const field = (name: string) => query(root, `[data-hud="${name}"]`);
  const set = (name: string, text: string | number) => {
    field(name).textContent = String(text);
  };
  const card = query(root, '[data-crash-card]');

  return {
    update(sim: Sim) {
      const m = toMph(sim.w.speed);
      const b = beaufortFor(m);
      set('wind', `${Math.round(m)} mph`);
      set('force', `${Math.round(m * 1.609)} km/h · F${b.force} ${b.name}`);
      set('alt', altitude(sim));
      set('line', lineOut(sim));
      const bar = field('tension');
      bar.style.width = `${Math.min(1, sim.G) * 100}%`;
      bar.style.background = tensionColor(sim.G);
      if (isDualLine(sim)) {
        set('zone', zone(sim));
        set('twists', twists(sim));
      }
      set('warn', warning(sim));
    },

    showResult(sim: Sim) {
      const landed = sim.mode === 'landed';
      const info = sim.cause ? CRASHES[sim.cause] : CLEAN_LANDING;
      card.classList.toggle('good', landed);
      for (const k of ['title', 'what', 'fix', 'src'] as const) {
        query(card, `[data-crash="${k}"]`).textContent = info[k];
      }
      card.hidden = false;
    },
    hideResult() {
      card.hidden = true;
    },
  };
}
