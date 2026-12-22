// Free-play simulator: settings, launch buttons, held controls, HUD and crash card.
import { KITES } from '~/data/kites';
import type { KiteId } from '~/data/kites';
import { PATTERNS } from '~/data/wind';
import type { PatternId } from '~/data/wind';
import { WORLD } from '~/data/world';
import { closest, query } from '~/lib/dom';
import { FT, mph } from '~/lib/units';
import type { SceneWorld } from '~/scene/world';
import { advance, createSim, launch } from '~/sim/physics';
import { isDualLine } from '~/sim/types';
import type { LaunchMethod, Sim } from '~/sim/types';

import { bindHoldKeys, bindHolds, holdInput, releaseAll } from './holds';
import type { Held } from './holds';
import { createHud } from './hud';

const HUD_INTERVAL = 0.1;

interface Config {
  kite: KiteId;
  pattern: PatternId;
  mean: number;
  lineLength: number;
  tail: number;
  tow: number;
  nearTrees: boolean;
  unequal: boolean;
}

type Control = HTMLInputElement | HTMLSelectElement;

function readControl(el: Control) {
  if (el instanceof HTMLInputElement && el.type === 'checkbox') {
    return el.checked;
  }
  return el.type === 'range' ? Number(el.value) : el.value;
}

function describeTow(tow: number) {
  if (tow < 0) {
    return 'toward tail (light wind)';
  }
  return tow > 0 ? 'toward nose (strong wind)' : 'middle';
}

const FORMAT = {
  mean: (v: number) => `${v} mph`,
  lineLength: (v: number) => `${Math.round(v * FT)} ft`,
  tail: (v: number) => (v === 0 ? 'none' : `${v}× kite length`),
  tow: describeTow,
};

export function createSimulator(root: HTMLElement) {
  const held: Held = {};
  const hud = createHud(root);
  const cfg: Config = {
    kite: 'diamond',
    pattern: 'gentle',
    mean: PATTERNS.gentle.mean,
    lineLength: 60,
    tail: KITES.diamond.tail,
    tow: 0,
    nearTrees: false,
    unequal: false,
  };
  let method: LaunchMethod = 'hand';
  let active = false;
  let shownMode: Sim['mode'] | null = null;
  let hudWait = 0;
  const acc = { t: 0 };

  const kiteSelect = query<HTMLSelectElement>(root, '[data-cfg="kite"]');
  const patternSelect = query<HTMLSelectElement>(root, '[data-cfg="pattern"]');
  for (const [id, k] of Object.entries(KITES)) {
    kiteSelect.add(new Option(k.name, id));
  }
  for (const [id, p] of Object.entries(PATTERNS)) {
    patternSelect.add(new Option(`${p.name} (~${p.mean} mph)`, id));
  }

  function syncControls() {
    for (const el of root.querySelectorAll<Control>('[data-cfg]')) {
      const value = cfg[el.dataset.cfg as keyof Config];
      if (el instanceof HTMLInputElement && el.type === 'checkbox') {
        el.checked = Boolean(value);
      } else {
        el.value = String(value);
      }
    }
    for (const [key, format] of Object.entries(FORMAT) as [keyof typeof FORMAT, (v: number) => string][]) {
      query(root, `[data-cfg-out="${key}"]`).textContent = format(cfg[key]);
    }
    const dual = KITES[cfg.kite].lines === 2;
    for (const el of root.querySelectorAll<HTMLElement>('[data-single]')) {
      el.hidden = dual;
    }
    for (const el of root.querySelectorAll<HTMLElement>('[data-dual]')) {
      el.hidden = !dual;
    }
    query(root, '[data-sim="launch"]').textContent = dual ? 'Launch (step back)' : 'Launch from the hand';
    query(root, '[data-sim-help]').textContent = dual
      ? 'Hold Left/Right (← →) to pull that hand back. Hold one side to loop. Land by steering to the edge of the window.'
      : 'Launch, then let line out (↓) while the kite pulls. Take in (↑) or pump (Space) when it sags.';
  }

  function build(): Sim {
    const tl = WORLD.treeLine;
    return createSim({
      kite: cfg.kite,
      pattern: { ...PATTERNS[cfg.pattern], mean: cfg.mean },
      seed: Math.floor(Math.random() * 1e6), // the sim itself is deterministic; free play varies by seed
      tail: cfg.tail,
      tow: cfg.tow,
      lineLength: cfg.lineLength,
      unequal: cfg.unequal,
      flyer: cfg.nearTrees ? { x: 0, z: tl.z + 3 * tl.h } : { x: 0, z: 0 },
    });
  }
  let sim = build();

  function rebuild() {
    sim = build();
    shownMode = null;
    hud.hideResult();
  }

  /** Changing the kite or the wind pattern also resets the settings that go with it. */
  function applyPresets(key: keyof Config) {
    if (key === 'kite') {
      const kite = KITES[cfg.kite];
      cfg.tail = kite.tail;
      cfg.lineLength = kite.lines === 2 ? 30 : 60; // sport kites fly on 60–100 ft lines (AKA web)
    }
    if (key === 'pattern') {
      const pattern = PATTERNS[cfg.pattern];
      cfg.mean = pattern.mean;
      cfg.nearTrees = !!pattern.nearTrees;
    }
  }

  root.addEventListener('input', (e) => {
    const el = closest<Control>(e, '[data-cfg]');
    if (!el) {
      return;
    }
    const key = el.dataset.cfg as keyof Config;
    Object.assign(cfg, { [key]: readControl(el) });
    applyPresets(key);
    syncControls();
    // Live tweaks that don't need a fresh kite.
    if (key === 'mean') {
      sim.wind.mean = mph(cfg.mean);
    } else if (key === 'lineLength' || key === 'tail' || key === 'tow') {
      sim[key] = cfg[key];
    } else {
      rebuild();
    }
  });

  root.addEventListener('click', (e) => {
    const act = closest(e, '[data-sim]')?.dataset.sim;
    if (!act) {
      return;
    }
    if (act !== 'relaunch') {
      method = act === 'long' ? 'long' : 'hand';
    }
    if (act === 'relaunch' || sim.mode !== 'ground') {
      rebuild();
    }
    launch(sim, method);
  });

  bindHoldKeys(root, held, () => active);
  bindHolds(root, held);
  if (matchMedia('(max-width: 800px)').matches) {
    query<HTMLDetailsElement>(root, '.sim-panel').open = false; // keep the sky visible on phones
  }
  syncControls();
  hud.hideResult();

  function updateHud(dt: number) {
    hudWait -= dt;
    if (sim.mode !== shownMode && sim.mode !== 'flying' && sim.mode !== 'ground') {
      hud.showResult(sim);
    }
    shownMode = sim.mode;
    if (hudWait <= 0) {
      hudWait = HUD_INTERVAL;
      hud.update(sim);
    }
  }

  return {
    get sim() {
      return sim;
    },
    setActive(on: boolean) {
      active = on;
      if (!on) {
        releaseAll(held);
      }
    },
    /** Fly for one drawn frame and show the result. */
    frame(world: SceneWorld, dt: number, t: number) {
      advance(sim, holdInput(held), dt, acc);
      updateHud(dt);
      world.setOverlays({ shell: isDualLine(sim) }); // show the wind window whenever a sport kite is up
      world.update(sim, dt, t, { follow: true });
    },
  };
}

export type Simulator = ReturnType<typeof createSimulator>;
