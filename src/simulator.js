// Free-play simulator: controls, keyboard/touch input, HUD and crash card.
import { createSim, launch } from './sim/physics.js';
import { CRASHES, FT, KITES, PATTERNS, WORLD, beaufortFor, mph, toMph } from './data.js';

/** Press-and-hold buttons ([data-hold]) set held[key] while pressed (pointer or keyboard). */
export function bindHolds(root, held) {
  for (const el of root.querySelectorAll('[data-hold]')) {
    const key = el.dataset.hold;
    const on = () => {
      held[key] = true;
      el.classList.add('active');
    };
    const off = () => {
      held[key] = false;
      el.classList.remove('active');
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      on();
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, off);
    el.addEventListener('keydown', (e) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      on();
    });
    el.addEventListener('keyup', (e) => (e.key === ' ' || e.key === 'Enter') && off());
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  addEventListener('blur', () => {
    for (const k in held) held[k] = false;
    for (const b of root.querySelectorAll('.hold.active')) b.classList.remove('active');
  });
}

export const holdInput = (held) => ({
  reel: (held.in ? 1 : 0) - (held.out ? 1 : 0),
  pump: !!held.pump,
  steer: (held.right ? 1 : 0) - (held.left ? 1 : 0),
});

const KEYS = { ArrowUp: 'in', KeyW: 'in', ArrowDown: 'out', KeyS: 'out', Space: 'pump', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };

export function zoneName(cosA) {
  return cosA > 0.75 ? 'Power zone' : cosA > 0.3 ? 'Mid window' : 'Edge';
}

export function createSimulator(root) {
  const $ = (s) => root.querySelector(s);
  const held = {};
  const cfg = { kite: 'diamond', pattern: 'gentle', mean: PATTERNS.gentle.mean, lineLength: 60, tail: KITES.diamond.tail, tow: 0, nearTrees: false, unequal: false };
  let sim;
  let method = 'hand';
  let active = false;
  let shownMode = null;
  let hudT = 0;

  const kiteSel = $('[data-cfg="kite"]');
  const patSel = $('[data-cfg="pattern"]');
  for (const [id, k] of Object.entries(KITES)) kiteSel.add(new Option(k.name, id));
  for (const [id, p] of Object.entries(PATTERNS)) patSel.add(new Option(`${p.name} (~${p.mean} mph)`, id));

  const fmt = {
    mean: (v) => `${v} mph`,
    lineLength: (v) => `${Math.round(v * FT)} ft`,
    tail: (v) => (v == 0 ? 'none' : `${v}× kite length`),
    tow: (v) => (v < 0 ? 'toward tail (light wind)' : v > 0 ? 'toward nose (strong wind)' : 'middle'),
  };
  function syncControls() {
    for (const el of root.querySelectorAll('[data-cfg]')) {
      const key = el.dataset.cfg;
      if (el.type === 'checkbox') el.checked = cfg[key];
      else el.value = cfg[key];
      const out = $(`[data-cfg-out="${key}"]`);
      if (out) out.textContent = fmt[key](cfg[key]);
    }
    const dual = KITES[cfg.kite].lines === 2;
    for (const el of root.querySelectorAll('[data-single]')) el.hidden = dual;
    for (const el of root.querySelectorAll('[data-dual]')) el.hidden = !dual;
    $('[data-sim="launch"]').textContent = dual ? 'Launch (step back)' : 'Launch from the hand';
    $('[data-sim-help]').textContent = dual
      ? 'Hold Left/Right (← →) to pull that hand back. Hold one side to loop. Land by steering to the edge of the window.'
      : 'Launch, then let line out (↓) while the kite pulls. Take in (↑) or pump (Space) when it sags.';
  }

  function rebuild() {
    const tl = WORLD.treeLine;
    sim = createSim({
      kite: cfg.kite,
      pattern: { ...PATTERNS[cfg.pattern], mean: cfg.mean },
      seed: (Math.random() * 1e6) | 0, // the sim itself is deterministic; free play varies by seed
      tail: cfg.tail,
      tow: cfg.tow,
      lineLength: cfg.lineLength,
      unequal: cfg.unequal,
      flyer: cfg.nearTrees ? { x: 0, z: tl.z + 3 * tl.h } : { x: 0, z: 0 },
    });
    shownMode = null;
    $('[data-crash-card]').hidden = true;
  }

  root.addEventListener('input', (e) => {
    const key = e.target.dataset.cfg;
    if (!key) return;
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'range' ? +e.target.value : e.target.value;
    cfg[key] = v;
    if (key === 'kite') {
      cfg.tail = KITES[v].tail;
      cfg.lineLength = KITES[v].lines === 2 ? 30 : 60; // sport kites fly on 60–100 ft lines (AKA web)
    }
    if (key === 'pattern') {
      const p = PATTERNS[v];
      cfg.mean = p.mean;
      cfg.nearTrees = !!p.nearTrees;
    }
    syncControls();
    // Live tweaks that don't need a fresh kite.
    if (key === 'mean' && sim) return void (sim.wind.mean = mph(cfg.mean));
    if (key === 'lineLength' && sim) return void (sim.lineLength = cfg.lineLength);
    if ((key === 'tail' || key === 'tow') && sim) return void (sim[key] = cfg[key]);
    rebuild();
  });

  root.addEventListener('click', (e) => {
    const act = e.target.closest('[data-sim]')?.dataset.sim;
    if (!act) return;
    if (act === 'launch' || act === 'long') {
      method = act === 'long' ? 'long' : 'hand';
      if (sim.mode !== 'ground') rebuild();
      launch(sim, method);
    }
    if (act === 'relaunch') {
      rebuild();
      launch(sim, method);
    }
  });

  const onKey = (down) => (e) => {
    const key = KEYS[e.code];
    if (!active || !key || (e.target instanceof Element && e.target.closest('input, select, textarea, button'))) return;
    e.preventDefault();
    held[key] = down;
    root.querySelector(`[data-hold="${key}"]`)?.classList.toggle('active', down);
  };
  addEventListener('keydown', onKey(true));
  addEventListener('keyup', onKey(false));
  bindHolds(root, held);
  if (matchMedia('(max-width: 800px)').matches) $('.sim-panel').open = false; // keep the sky visible on phones
  syncControls();
  rebuild();

  function hud(dt) {
    hudT -= dt;
    if (sim.mode !== shownMode && sim.mode !== 'flying' && sim.mode !== 'ground') showCrash();
    shownMode = sim.mode;
    if (hudT > 0) return;
    hudT = 0.1;
    const m = toMph(sim.w.speed);
    const b = beaufortFor(m);
    $('[data-hud="wind"]').textContent = `${Math.round(m)} mph`;
    $('[data-hud="force"]').textContent = `${Math.round(m * 1.609)} km/h · F${b.force} ${b.name}`;
    $('[data-hud="alt"]').textContent = `${Math.max(0, Math.round(sim.pos.y * FT))} ft`;
    $('[data-hud="line"]').textContent = `${Math.round(sim.L * FT)} ft`;
    const bar = $('[data-hud="tension"]');
    bar.style.width = `${Math.min(1, sim.G) * 100}%`;
    bar.style.background = sim.G > 0.9 ? 'var(--bad)' : sim.G > 0.7 ? 'var(--warn)' : 'var(--good)';
    if (sim.k.lines === 2) {
      $('[data-hud="zone"]').textContent = sim.mode === 'flying' ? zoneName(sim.cosA) : '–';
      $('[data-hud="twists"]').textContent = Math.trunc(sim.twist / (2 * Math.PI));
    }
    $('[data-hud="warn"]').textContent = warning(sim);
  }

  function showCrash() {
    const card = $('[data-crash-card]');
    const landed = sim.mode === 'landed';
    const c = landed ? { title: 'Clean landing', what: 'You flew to the edge of the window until the kite ran out of power and let it settle.', fix: 'That is exactly how the pros land.', src: 'Kite Guys' } : CRASHES[sim.cause];
    card.classList.toggle('good', landed);
    for (const k of ['title', 'what', 'fix', 'src']) card.querySelector(`[data-crash="${k}"]`).textContent = c[k];
    card.hidden = false;
  }

  return {
    get sim() {
      return sim;
    },
    input: () => holdInput(held),
    setActive(on) {
      active = on;
      if (!on) for (const k in held) held[k] = false;
    },
    hud,
  };
}

export function warning(sim) {
  if (sim.mode === 'ground') return 'Press Launch to fly.';
  if (sim.mode !== 'flying') return '';
  if (sim.G >= 0.7) return 'Heavy pull: this could drag you off your feet.';
  if (sim.pos.y * FT > WORLD.faaFeet) return 'Above 500 ft: over the FAA limit.';
  if (sim.w.inZone) return 'Turbulence from the trees!';
  if (sim.over > 0.05) return 'Overpowered: add tail or move the tow point toward the nose.';
  if (sim.lift < 0.4) return 'Losing lift: take in line or pump.';
  return '';
}
