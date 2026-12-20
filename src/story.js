// Scroll story: each <section data-chapter> sets a camera pose, a kite demo and its widgets.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { advance, autopilot, createSim, launch } from './sim/physics.js';
import { ANATOMY, CRASHES, FT, KITES, PATTERNS, SOURCES, SPOTS, WORLD, beaufortFor, mph, toMph } from './data.js';
import { bindHolds, holdInput, zoneName } from './simulator.js';

gsap.registerPlugin(ScrollTrigger);

const steady = (mean, extra = {}) => ({ mean, g: 0.06, shift: 0.04, ...extra });
const LOOP = (2 * Math.PI) / KITES.sport.turnRate;
const NEAR_TREES = { x: 0, z: WORLD.treeLine.z + 3 * WORLD.treeLine.h };

// Tiny vector helpers for the dual-line autopilot.
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });

/** Steer a dual-line kite gently back to "heading up" so it parks overhead between manoeuvres. */
function dualHold(sim) {
  const p = sim.p;
  const up = { x: -p.y * p.x, y: 1 - p.y * p.y, z: -p.y * p.z };
  const n = Math.hypot(up.x, up.y, up.z) || 1;
  const side = dot(up, cross(p, sim.u)) / n;
  const along = dot(up, sim.u) / n;
  return { steer: Math.max(-1, Math.min(1, 2.5 * side + (along < 0 ? Math.sign(side || 1) : 0))) };
}

/** Put a kite straight into steady flight for demos that start mid-air. */
function airborne(sim, { el, heading = 'up' } = {}) {
  launch(sim);
  sim.grace = 0.5;
  if (sim.k.lines === 2) {
    el ??= 0.7;
    sim.p = { x: 0, y: Math.sin(el), z: Math.cos(el) };
    const up = { x: 0, y: Math.cos(el), z: -Math.sin(el) };
    sim.u = { up, down: { x: 0, y: -up.y, z: -up.z }, right: { x: -1, y: 0, z: 0 }, left: { x: 1, y: 0, z: 0 } }[heading];
    sim.v = 8;
  } else {
    sim.L = sim.lineLength;
    sim.theta = el ?? sim.k.thetaMax * 0.9;
  }
  return sim;
}

// Close-up spot in front of the display camera, farther away for bigger kites.
const displayAt = (id) => [0, 4, 5.5 + 4.2 * KITES[id].size];

const CAM = {
  hero: [[-15, 2.6, -17], [2, 19, 26]],
  display: [[0.6, 4.2, 3], [0, 4, 9]],
  spot: [[-240, 190, 26], [0, 0, 26]],
  setup: [[-7, 3.2, 0.5], [0, 0.4, 5.5]],
  steer: [[0, 9, -44], [0, 14, 12]],
  tangles: [[-7, 2.2, -6], [0, 9, 18]],
};

export function createStory(world, simulator, { reduced, labelLayer }) {
  const S = { id: null, pending: null, sim: null, acc: { t: 0 }, cfg: null, relaunchAt: 0, clock: 0, readT: 0, landing: false };
  const held = {};
  const mobile = matchMedia('(max-width: 800px)');
  const section = (id) => document.querySelector(`[data-chapter="${id}"]`);
  const inChapter = (sel) => section(S.id)?.querySelector(sel);
  const pressed = (group, el) => {
    for (const b of document.querySelectorAll(`[${group}]`)) b.setAttribute('aria-pressed', String(b === el));
  };
  const status = (html, bad = false) => {
    const el = inChapter('[data-status]');
    if (!el) return;
    el.innerHTML = html;
    el.classList.toggle('bad', bad);
  };
  const crashText = (cause) => (cause ? CRASHES[cause] : { title: 'Clean landing', what: 'The kite ran out of power at the edge of the window and settled.', fix: '', src: 'Kite Guys' });

  // ---------- demos ----------
  function run(cfg) {
    const { kite, pattern, seed = 3, tail, tow, L = 60, flyer, unequal, start = 'airborne', method = 'hand', el, heading } = cfg;
    const sim = createSim({ kite, pattern, seed, tail, tow, lineLength: L, flyer, unequal });
    if (start === 'airborne') airborne(sim, { el, heading });
    else if (start === 'launch') launch(sim, method);
    S.sim = sim;
    S.cfg = cfg;
    S.acc.t = 0;
    S.autoL = cfg.autoL ?? L;
    S.relaunchAt = 0;
    S.lastMode = sim.mode;
    S.helper = cfg.helper ? { x: sim.pos.x + 0.7, z: sim.pos.z + 0.6 } : null;
    S.landing = false;
    status('');
  }
  const rerun = () => run(S.cfg);

  function input() {
    const sim = S.sim;
    let inp = {};
    if (sim.mode === 'flying' && S.cfg.drive !== 'none') inp = sim.k.lines === 2 ? dualHold(sim) : autopilot(sim, S.autoL);
    const scripted = S.cfg.script?.(sim.t, sim);
    if (scripted) inp = { ...inp, ...scripted };
    const user = holdInput(held);
    if (user.reel || user.pump) {
      inp = { ...inp, reel: user.reel, pump: user.pump };
      S.autoL = sim.L; // after you take over, the helper only rescues a sagging kite
    }
    if (user.steer) inp = { ...inp, steer: user.steer };
    return inp;
  }

  function outcome(sim) {
    S.cfg.onEnd?.(sim);
    if (S.id === 'crash') return;
    const c = crashText(sim.cause);
    if (S.id !== 'spot') status(`<b>${c.title}.</b> ${c.what}${c.fix ? ` <em>Fix:</em> ${c.fix}` : ''}`, sim.mode !== 'landed');
    if (S.cfg.relaunch !== false) S.relaunchAt = S.clock + 4;
  }

  // ---------- chapters ----------
  const state = { anatomy: 'diamond', style: 'diamond', windMph: 10, spot: 'A', launch: 'hand', pattern: 'light', maneuver: 'free', crash: null };

  const LAUNCHES = {
    hand: { kite: 'diamond', tail: 4, pattern: steady(10), start: 'launch', method: 'hand' },
    long: { kite: 'delta', pattern: steady(6.5, { g: 0.1 }), start: 'launch', method: 'long', L: 45, helper: true },
    solo: { kite: 'delta', pattern: steady(6.5, { g: 0.1 }), start: 'launch', method: 'long', L: 45 },
    strong: { kite: 'box', pattern: steady(20, { g: 0.15 }), start: 'launch', method: 'hand' },
    dual: { kite: 'sport', pattern: steady(11), start: 'launch', L: 30 },
  };

  const MANEUVERS = {
    free: { heading: 'up', el: 0.7 },
    turn: { heading: 'up', el: 0.45, script: (t) => (t < 1 ? { steer: 0 } : t < 1.6 ? { steer: 1 } : t < 3.8 ? { steer: 0 } : t < 4.4 ? { steer: -1 } : t < 7 ? { steer: 0 } : null) },
    loop: { heading: 'up', el: 0.65, script: (t) => (t < 1 ? { steer: 0 } : t < 1 + LOOP ? { steer: 1 } : t < 6 ? { steer: 0 } : null) },
    eight: {
      heading: 'up', el: 0.7,
      script: (t) => {
        if (t < 1 || t > 17) return t > 17 ? null : { steer: 0 };
        const c = (t - 1) % (2 * LOOP + 1.4);
        return { steer: c < LOOP ? -1 : c < LOOP + 0.7 ? 0 : c < 2 * LOOP + 0.7 ? 1 : 0 };
      },
    },
    land: { heading: 'right', el: 0.32, drive: 'none', script: () => ({ steer: 0 }) },
  };

  const gust = (t0, dur, mult) => ({ t: t0, dur, mult });
  const CRASH_DEMOS = {
    'too-little-wind': { kite: 'delta', pattern: steady(3), L: 30, drive: 'none' },
    'too-much-wind': { kite: 'diamond', tail: 0, pattern: steady(21), L: 50 },
    lull: { kite: 'box', pattern: steady(14, { events: [gust(3, 2.5, 1.4), gust(5.5, 99, 0.25)] }), L: 50 },
    'line-snapped': { kite: 'delta', pattern: steady(12, { events: [gust(3, 3, 2.4)] }), L: 50 },
    turbulence: { kite: 'diamond', tail: 4, pattern: steady(10, { g: 0.25 }), flyer: NEAR_TREES, start: 'launch' },
    oversteer: { kite: 'sport', pattern: steady(13), L: 30, el: 0.25, heading: 'right', drive: 'none', script: (t) => ({ steer: t > 0.8 ? 1 : 0 }) },
    'power-zone': { kite: 'sport', pattern: steady(13), L: 30, el: 0.75, heading: 'down', drive: 'none', script: () => ({ steer: 0 }) },
    unequal: { kite: 'sport', pattern: steady(13), L: 30, el: 0.5, heading: 'up', unequal: true, drive: 'none' },
    tree: { kite: 'diamond', tail: 4, pattern: steady(10, { events: [gust(0.3, 99, 0.15)] }), L: 90, el: 0.35, script: () => ({ reel: 0 }) },
    'power-line': { kite: 'delta', pattern: steady(10, { events: [gust(0.3, 99, 0.15)] }), L: 170, el: 0.15, flyer: { x: 30, z: 0 }, script: () => ({ reel: 0 }) },
  };

  function runPattern(id) {
    const p = PATTERNS[id];
    run({ kite: p.kite, pattern: p, tail: p.tail, tow: p.tow ?? 0, flyer: p.nearTrees ? NEAR_TREES : undefined, start: 'launch', method: id === 'light' ? 'long' : 'hand', L: 60, seed: 7 });
    const k = KITES[p.kite];
    inChapter('[data-pattern-info]').innerHTML = `<h4>${p.name} · about ${p.mean} mph</h4><p>Demo kite: <b>${k.name}</b>${p.tail === 0 ? ', no tail' : ''}${p.tow === 1 ? ', tow point high' : p.tow === -1 ? ', tow point low' : ''}.</p><ul class="facts">${p.tips.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  }

  function runSpot(id) {
    const s = SPOTS.find((x) => x.id === id);
    state.spot = id;
    const info = section('spot').querySelector('[data-spot-info]');
    info.innerHTML = `<h4>Spot ${id}</h4><p>${s.verdict}</p><p class="src-line">Watch: the wind drops out after 14 seconds…</p>`;
    run({
      kite: 'delta', pattern: steady(10, { events: [gust(14, 99, 0.12)] }), flyer: { x: s.x, z: s.z }, start: 'launch', L: 80,
      script: (t) => (t > 14 ? { reel: 0 } : null),
      onEnd: (sim) => {
        const c = crashText(sim.cause);
        const harmless = sim.cause === 'lull' || sim.cause === 'too-little-wind';
        info.querySelector('.src-line').innerHTML = harmless ? '<b>Result:</b> the kite floated down onto open grass. No harm done.' : `<b>Result: ${c.title}.</b> ${c.fix}`;
      },
    });
  }

  function renderStyle(id) {
    const k = KITES[id];
    const pct = (m) => `${(m / 31) * 100}%`;
    section('styles').querySelector('[data-style-info]').innerHTML = `
      <h4>${k.name}</h4>
      <div class="range" role="img" aria-label="Flies in ${k.range}"><i style="left:${pct(k.min)};right:calc(100% - ${pct(k.max)})"></i>${[0, 4, 13, 19, 25, 31].map((m) => `<span style="left:${pct(m)}">${m}</span>`).join('')}</div>
      <p><b>Wind:</b> ${k.range} <cite class="src">${k.src}</cite></p>
      <p><b>Beginner friendly:</b> <span class="dots" aria-label="${k.beginner} out of 5">${'★'.repeat(k.beginner)}${'☆'.repeat(5 - k.beginner)}</span></p>
      <p>${k.character}</p>
      <p class="note">${k.blurb}</p>`;
  }

  function renderBeaufort(m) {
    const b = beaufortFor(m);
    const verdict = { 'too little': ['too-little', 'Too little'], yes: ['', 'Yes!'], 'too much': ['too-much', 'Too much'] }[b.verdict];
    section('wind').querySelector('[data-wind-out]').textContent = `${m} mph`;
    section('wind').querySelector('[data-beaufort]').innerHTML = `
      <div class="row"><b>Force ${b.force} · ${b.name}</b><span class="badge ${verdict[0]}">${verdict[1]}</span></div>
      <div class="row">${b.sign} · ${Math.round(m * 1.609)} km/h · ${Math.round(m * 0.869)} knots</div>
      <div>${b.note}</div>
      <div class="fit">${Object.values(KITES).map((k) => `<span class="${m >= k.min && m <= k.max ? '' : 'no'}">${k.name}</span>`).join('')}</div>
      <p class="src-line"><cite class="src">AKA · WindUp</cite></p>`;
  }

  const CH = {
    hero: { cam: CAM.hero, enter: () => run({ kite: 'delta', pattern: steady(11), L: 55 }) },
    anatomy: { cam: CAM.display, display: () => displayAt(state.anatomy), labels: true, enter: () => run({ kite: state.anatomy, pattern: steady(10), start: 'ground' }) },
    styles: { cam: CAM.display, display: () => displayAt(state.style), enter: () => (renderStyle(state.style), run({ kite: state.style, pattern: steady(10), start: 'ground' })) },
    wind: { follow: true, enter: () => (renderBeaufort(state.windMph), run({ kite: 'delta', pattern: steady(state.windMph, { g: 0.12 }), L: 45 })) },
    spot: { cam: CAM.spot, overlays: { spots: true, zone: true }, enter: () => runSpot(state.spot) },
    setup: {
      cam: CAM.setup, labels: true,
      enter: () => {
        run({ kite: 'diamond', tail: 4, pattern: steady(9), start: 'ground' });
        S.sim.pos = { x: 0, y: 0.3, z: 6 }; // laid out on the grass, line running back to your hands
      },
    },
    launch: { follow: true, enter: () => run(LAUNCHES[state.launch]) },
    climb: { follow: true, enter: () => run({ kite: 'delta', pattern: steady(10, { g: 0.1 }), L: 150, autoL: 30, start: 'launch' }) },
    winds: { follow: true, enter: () => runPattern(state.pattern) },
    steer: { cam: CAM.steer, overlays: { shell: true }, enter: () => run({ kite: 'sport', pattern: steady(11), L: 30, ...MANEUVERS[state.maneuver] }) },
    crash: { follow: true, enter: () => (state.crash ? runCrash(state.crash) : run({ kite: 'diamond', tail: 4, pattern: steady(10), L: 50 })) },
    tangles: { cam: CAM.tangles, enter: () => run({ kite: 'diamond', tail: 4, pattern: steady(9), L: 40 }) },
    land: { follow: true, enter: () => run({ kite: 'delta', pattern: steady(11), L: 30 }) },
    sim: { follow: true, interactive: true, enter: () => {} },
  };

  function runCrash(cause) {
    state.crash = cause;
    const c = CRASHES[cause];
    const info = section('crash').querySelector('[data-crash-info]');
    info.innerHTML = `<h4>${c.title}</h4><p>${c.what}</p><p><em>Fix:</em> ${c.fix} <cite class="src">${c.src}</cite></p><p class="src-line" data-result>Watch…</p>`;
    run({
      pattern: steady(10), ...CRASH_DEMOS[cause], relaunch: false,
      onEnd: (sim) => {
        const r = crashText(sim.cause);
        info.querySelector('[data-result]').innerHTML = `<b>Result:</b> ${r.title}. ${sim.cause === cause ? '' : r.what}`;
      },
    });
  }

  // ---------- widgets ----------
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.anatomy) (state.anatomy = d.anatomy), pressed('data-anatomy', b), S.id === 'anatomy' && enter('anatomy');
    else if (d.style) (state.style = d.style), pressed('data-style', b), S.id === 'styles' && enter('styles');
    else if (d.launch) {
      state.launch = d.launch;
      pressed('data-launch', b);
      for (const m of document.querySelectorAll('[data-method]')) m.hidden = m.dataset.method !== d.launch;
      if (S.id === 'launch') CH.launch.enter();
    } else if (d.pattern) (state.pattern = d.pattern), pressed('data-pattern', b), S.id === 'winds' && runPattern(d.pattern);
    else if (d.maneuver) (state.maneuver = d.maneuver), S.id === 'steer' && CH.steer.enter();
    else if (d.crash && b.closest('[data-chapter="crash"]')) pressed('data-crash', b), S.id === 'crash' && runCrash(d.crash);
    else if ('land' in d && S.id === 'land') {
      if (S.sim.mode !== 'flying') CH.land.enter();
      S.autoL = 3;
      S.landing = true;
      status('Reeling in steadily, keeping the line tight…');
    }
  });

  labelLayer.addEventListener('click', (e) => {
    const part = e.target.closest('[data-part]');
    const spot = e.target.closest('[data-spot]');
    if (part) {
      for (const l of labelLayer.querySelectorAll('.label.on')) l.classList.remove('on');
      part.classList.add('on');
      const [title, text] = ANATOMY[part.dataset.part];
      const info = inChapter('[data-part-info]');
      if (info) info.innerHTML = `<h4>${title}</h4>${text}`;
    }
    if (spot && S.id === 'spot') runSpot(spot.dataset.spot);
  });

  section('wind').querySelector('[data-wind]').addEventListener('input', (e) => {
    state.windMph = +e.target.value;
    renderBeaufort(state.windMph);
    if (S.id !== 'wind') return;
    S.cfg.pattern = steady(state.windMph, { g: 0.12 });
    S.sim.wind.mean = mph(state.windMph);
  });

  for (const id of ['climb', 'steer']) bindHolds(section(id), held);

  // Progress dots + source list.
  const sections = [...document.querySelectorAll('[data-chapter]')];
  const nav = document.querySelector('.progress');
  nav.innerHTML = sections.map((s) => `<li><a href="#${s.id}" title="${s.dataset.title}" aria-label="${s.dataset.title}"></a></li>`).join('');
  document.querySelector('[data-sources]').innerHTML = Object.entries(SOURCES).map(([k, v]) => `<li><b>${k}</b>: ${v}</li>`).join('');
  renderStyle(state.style);
  renderBeaufort(state.windMph);

  // ---------- scroll wiring ----------
  ScrollTrigger.config({ ignoreMobileResize: true });
  const triggers = sections.map((el) =>
    ScrollTrigger.create({ trigger: el, start: 'top center', end: 'bottom center', onToggle: (st) => st.isActive && (S.pending = el.dataset.chapter) }),
  );
  // Toggles can be missed when the browser restores a scroll position, so re-check after refreshes and when scrolling stops.
  const sync = () => {
    const active = triggers.find((t) => t.isActive);
    if (active) S.pending = active.trigger.dataset.chapter;
  };
  ScrollTrigger.addEventListener('refresh', sync);
  ScrollTrigger.addEventListener('scrollEnd', sync);
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  S.pending = triggers.find((t) => t.isActive)?.trigger.dataset.chapter ?? 'hero';

  function relayout() {
    const ch = CH[S.id];
    if (!ch) return;
    if (ch.interactive) world.setFrame(0, 0);
    else if (mobile.matches) world.setFrame(0, -0.25);
    else world.setFrame(section(S.id).querySelector('.card.wide') ? 0.2 : 0.16, 0);
  }

  function enter(id) {
    S.id = id;
    const ch = CH[id];
    world.setOverlays(ch.overlays);
    world.showLabels(!!ch.labels);
    S.display = ch.display ? { pos: ch.display() } : null;
    S.follow = !!ch.follow;
    gsap.killTweensOf([world.view.pos, world.view.target]);
    if (ch.cam) {
      const [p, t] = ch.cam;
      const opts = { duration: reduced ? 0 : 1.6, ease: 'power2.inOut' };
      gsap.to(world.view.pos, { x: p[0], y: p[1], z: p[2], ...opts });
      gsap.to(world.view.target, { x: t[0], y: t[1], z: t[2], ...opts });
    }
    relayout();
    simulator.setActive(!!ch.interactive);
    for (const k in held) held[k] = false;
    ch.enter();
    for (const a of nav.querySelectorAll('a')) {
      if (a.hash === `#${section(id).id}`) a.setAttribute('aria-current', 'step');
      else a.removeAttribute('aria-current');
    }
  }

  function readouts(sim) {
    const set = (k, v) => {
      const el = inChapter(`[data-readout="${k}"]`);
      if (el) el.textContent = v;
    };
    set('alt', `${Math.max(0, Math.round(sim.pos.y * FT))} ft`);
    set('line', `${Math.round(sim.L * FT)} ft`);
    set('wind', `${Math.round(toMph(sim.w.speed))} mph`);
    if (sim.k.lines === 2) {
      set('zone', sim.mode === 'flying' ? zoneName(sim.cosA) : '–');
      set('twists', Math.trunc(sim.twist / (2 * Math.PI)));
    }
    // Uneven lines don't crash on their own: the kite just keeps looping and twisting the lines.
    if (S.id === 'crash' && state.crash === 'unequal' && sim.mode === 'flying') {
      const r = section('crash').querySelector('[data-result]');
      const n = Math.trunc(sim.twist / (2 * Math.PI));
      if (r) r.innerHTML = `<b>Result:</b> hands level, yet the kite keeps turning toward the shorter line: <b>${n}</b> line twist${n === 1 ? '' : 's'} so far.`;
    }
  }

  function frame(dt, t) {
    S.clock = t;
    if (S.pending && S.pending !== S.id) enter(S.pending);
    S.pending = null;
    const interactive = CH[S.id].interactive;
    const sim = interactive ? simulator.sim : S.sim;
    advance(sim, interactive ? simulator.input() : input(), dt, S.acc);
    if (interactive) {
      simulator.hud(dt);
      world.setOverlays({ shell: sim.k.lines === 2 }); // show the wind window whenever a sport kite is up
    }
    else {
      if (sim.mode !== S.lastMode && sim.mode !== 'flying' && sim.mode !== 'ground') outcome(sim);
      S.lastMode = sim.mode;
      if (S.relaunchAt && t > S.relaunchAt) rerun();
      if (S.landing && sim.mode === 'flying' && sim.L <= 4.2) {
        sim.mode = 'ground';
        S.landing = false;
        status('<b>Landed.</b> Kite back in hand. Pile the line loosely and wind it up later, not under tension.');
      }
      S.readT -= dt;
      if (S.readT <= 0) (S.readT = 0.1), readouts(sim);
    }
    const helper = S.helper && sim.t < 1.2 ? S.helper : null;
    world.update(sim, dt, t, { display: S.display, follow: S.follow, helper });
  }

  return {
    frame,
    relayout,
    get sim() {
      return CH[S.id]?.interactive ? simulator.sim : S.sim;
    },
  };
}
