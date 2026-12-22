// Scroll story: each <section data-chapter> sets a camera shot, a kite demo and its widgets.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { ANATOMY } from '~/data/anatomy';
import type { AnatomyPart } from '~/data/anatomy';
import type { CrashCause } from '~/data/crashes';
import { KITES } from '~/data/kites';
import type { KiteId } from '~/data/kites';
import type { PatternId } from '~/data/wind';
import { spotById } from '~/data/world';
import type { SpotId } from '~/data/world';
import { closest, prefersReducedMotion, query } from '~/lib/dom';
import { mph, toMph } from '~/lib/units';
import type { Overlays, SceneWorld } from '~/scene/world';
import { isDualLine } from '~/sim/types';
import type { Sim } from '~/sim/types';

import { bindHolds, releaseAll } from '../simulator/holds';
import type { Held } from '../simulator/holds';
import { altitude, lineOut, twists, zone } from '../simulator/hud';
import type { Simulator } from '../simulator/simulator';
import { SHOTS, moveTo } from './camera';
import type { Shot } from './camera';
import { CRASH_DEMOS, LAUNCHES, maneuverDemo, patternDemo, spotDemo, steady } from './demos';
import type { Demo, LaunchId, ManeuverId } from './demos';
import { createPlayer } from './player';
import { beaufortHtml, crashHtml, patternHtml, resultOf, sourcesHtml, styleHtml } from './templates';

gsap.registerPlugin(ScrollTrigger);

const READOUT_INTERVAL = 0.1;

const CHAPTER_IDS = [
  'hero',
  'anatomy',
  'styles',
  'wind',
  'spot',
  'setup',
  'launch',
  'climb',
  'winds',
  'steer',
  'crash',
  'tangles',
  'land',
  'sim',
] as const;
type ChapterId = (typeof CHAPTER_IDS)[number];

interface Chapter {
  /** Fixed camera shot; without one the camera follows the kite. */
  shot?: Shot;
  /** Show this kite close up instead of flying. */
  display?: () => KiteId;
  /** Show the clickable part labels. */
  labels?: boolean;
  overlays?: Overlays;
  enter?: () => void;
}

const section = (id: ChapterId) => query(document, `[data-chapter="${id}"]`);

/** Close-up spot in front of the display camera, farther away for bigger kites. */
const displayPosition = (id: KiteId): [number, number, number] => [0, 4, 5.5 + 4.2 * KITES[id].size];

const pressOnly = (group: string, pressed: Element) => {
  for (const b of document.querySelectorAll(`[${group}]`)) {
    b.setAttribute('aria-pressed', String(b === pressed));
  }
};

export function createStory(world: SceneWorld, simulator: Simulator, labelLayer: HTMLElement) {
  const reduced = prefersReducedMotion();
  const mobile = matchMedia('(max-width: 800px)');
  const held: Held = {};

  let current: ChapterId | null = null;
  let pending: ChapterId | null = 'hero';
  let readoutWait = 0;

  /** What the reader has picked in each chapter. */
  const picked = {
    anatomy: 'diamond' as KiteId,
    style: 'diamond' as KiteId,
    spot: 'A' as SpotId,
    launch: 'hand' as LaunchId,
    pattern: 'light' as PatternId,
    maneuver: 'free' as ManeuverId,
    crash: null as CrashCause | null,
  };

  const inChapter = (selector: string) => (current ? section(current).querySelector<HTMLElement>(selector) : null);

  function setStatus(html: string, bad = false) {
    const el = inChapter('[data-status]');
    if (!el) {
      return;
    }
    el.innerHTML = html;
    el.classList.toggle('bad', bad);
  }

  const player = createPlayer(held, {
    onStart: () => setStatus(''),
    onEnd(sim) {
      if (current === 'crash' || current === 'spot') {
        return;
      } // these report in their own info box
      const r = resultOf(sim.cause);
      setStatus(`<b>${r.title}.</b> ${r.what}${r.fix ? ` <em>Fix:</em> ${r.fix}` : ''}`, sim.mode !== 'landed');
    },
    onLanded: () =>
      setStatus('<b>Landed.</b> Kite back in hand. Pile the line loosely and wind it up later, not under tension.'),
  });

  // ---------- chapters ----------
  const windDemo: Demo = { kite: 'delta', pattern: steady(10, { g: 0.12 }), L: 45 };
  const landDemo: Demo = { kite: 'delta', pattern: steady(11), L: 30 };

  function showWind(speed: number) {
    query(section('wind'), '[data-wind-out]').textContent = `${speed} mph`;
    query(section('wind'), '[data-beaufort]').innerHTML = beaufortHtml(speed);
  }

  function showStyle(id: KiteId) {
    query(section('styles'), '[data-style-info]').innerHTML = styleHtml(id);
  }

  function playPattern() {
    player.play(patternDemo(picked.pattern));
    query(section('winds'), '[data-pattern-info]').innerHTML = patternHtml(picked.pattern);
  }

  function playSpot() {
    const info = query(section('spot'), '[data-spot-info]');
    info.innerHTML = `<h4>Spot ${picked.spot}</h4><p>${spotById(picked.spot).verdict}</p><p class="src-line">Watch: the wind drops out after 14 seconds…</p>`;
    player.play({
      ...spotDemo(picked.spot),
      onEnd(sim) {
        const harmless = sim.cause === 'lull' || sim.cause === 'too-little-wind';
        const r = resultOf(sim.cause);
        query(info, '.src-line').innerHTML = harmless
          ? '<b>Result:</b> the kite floated down onto open grass. No harm done.'
          : `<b>Result: ${r.title}.</b> ${r.fix}`;
      },
    });
  }

  function playCrash(cause: CrashCause) {
    const info = query(section('crash'), '[data-crash-info]');
    info.innerHTML = crashHtml(cause);
    player.play({
      ...CRASH_DEMOS[cause],
      relaunch: false,
      onEnd(sim) {
        const r = resultOf(sim.cause);
        query(info, '[data-result]').innerHTML = `<b>Result:</b> ${r.title}. ${sim.cause === cause ? '' : r.what}`;
      },
    });
  }

  const onGrass = (kite: KiteId): Demo => ({ kite, pattern: steady(10), start: 'ground' });

  const chapters: Record<ChapterId, Chapter> = {
    hero: { shot: SHOTS.hero, enter: () => player.play({ kite: 'delta', pattern: steady(11), L: 55 }) },
    anatomy: {
      shot: SHOTS.display,
      display: () => picked.anatomy,
      labels: true,
      enter: () => player.play(onGrass(picked.anatomy)),
    },
    styles: {
      shot: SHOTS.display,
      display: () => picked.style,
      enter() {
        showStyle(picked.style);
        player.play(onGrass(picked.style));
      },
    },
    wind: { enter: () => player.play(windDemo) },
    spot: { shot: SHOTS.spot, overlays: { spots: true, zone: true }, enter: playSpot },
    setup: {
      shot: SHOTS.setup,
      labels: true,
      enter() {
        player.play({ kite: 'diamond', tail: 4, pattern: steady(9), start: 'ground' });
        player.sim.pos = { x: 0, y: 0.3, z: 6 }; // laid out on the grass, line running back to your hands
      },
    },
    launch: { enter: () => player.play(LAUNCHES[picked.launch]) },
    climb: {
      enter: () => player.play({ kite: 'delta', pattern: steady(10, { g: 0.1 }), L: 150, autoL: 30, start: 'launch' }),
    },
    winds: { enter: playPattern },
    steer: { shot: SHOTS.steer, overlays: { shell: true }, enter: () => player.play(maneuverDemo(picked.maneuver)) },
    crash: {
      enter() {
        if (picked.crash) {
          playCrash(picked.crash);
        } else {
          player.play({ kite: 'diamond', tail: 4, pattern: steady(10), L: 50, relaunch: false });
        }
      },
    },
    tangles: {
      shot: SHOTS.tangles,
      enter: () => player.play({ kite: 'diamond', tail: 4, pattern: steady(9), L: 40 }),
    },
    land: { enter: () => player.play(landDemo) },
    // Free play: the simulator brings its own flight.
    sim: {},
  };

  /** Make room for the text card: beside it on wide screens, above it on phones. */
  function relayout() {
    if (!current) {
      return;
    }
    if (current === 'sim') {
      world.setFrame(0, 0);
    } else if (mobile.matches) {
      world.setFrame(0, -0.25);
    } else {
      world.setFrame(section(current).querySelector('.card.wide') ? 0.2 : 0.16, 0);
    }
  }

  const nav = query(document, '.progress');

  function enter(id: ChapterId) {
    current = id;
    const chapter = chapters[id];
    world.setOverlays(chapter.overlays);
    world.showLabels(!!chapter.labels);
    moveTo(world, chapter.shot, reduced);
    relayout();
    simulator.setActive(id === 'sim');
    releaseAll(held);
    chapter.enter?.();
    const hash = `#${section(id).id}`;
    for (const a of nav.querySelectorAll('a')) {
      if (a.hash === hash) {
        a.setAttribute('aria-current', 'step');
      } else {
        a.removeAttribute('aria-current');
      }
    }
  }

  // ---------- widgets ----------
  /** Re-entering refreshes a close-up; elsewhere only the flight restarts, so the camera stays put. */
  const enterAgain = (id: ChapterId) => (chapters[id].display ? enter(id) : chapters[id].enter?.());

  /** Buttons with [data-<name>] pick a value for a chapter and replay it if the reader is there. */
  function bindPicker<K extends keyof typeof picked>(
    id: ChapterId,
    name: K,
    { pressed = true, onPick }: { pressed?: boolean; onPick?: () => void } = {}
  ) {
    section(id).addEventListener('click', (e) => {
      const button = closest(e, `button[data-${name}]`);
      if (!button) {
        return;
      }
      picked[name] = button.dataset[name] as (typeof picked)[K];
      if (pressed) {
        pressOnly(`data-${name}`, button);
      }
      onPick?.();
      if (current === id) {
        enterAgain(id);
      }
    });
  }
  bindPicker('anatomy', 'anatomy');
  bindPicker('styles', 'style');
  bindPicker('launch', 'launch', {
    onPick() {
      for (const m of document.querySelectorAll<HTMLElement>('[data-method]')) {
        m.hidden = m.dataset.method !== picked.launch;
      }
    },
  });
  bindPicker('winds', 'pattern');
  bindPicker('steer', 'maneuver', { pressed: false });
  bindPicker('crash', 'crash');

  query(section('land'), '[data-land]').addEventListener('click', () => {
    if (current !== 'land') {
      return;
    }
    player.land(landDemo);
    setStatus('Reeling in steadily, keeping the line tight…');
  });

  labelLayer.addEventListener('click', (e) => {
    const part = closest(e, '[data-part]');
    const spot = closest(e, '[data-spot]');
    if (part) {
      for (const l of labelLayer.querySelectorAll('.label.on')) {
        l.classList.remove('on');
      }
      part.classList.add('on');
      const [title, text] = ANATOMY[part.dataset.part as AnatomyPart];
      const info = inChapter('[data-part-info]');
      if (info) {
        info.innerHTML = `<h4>${title}</h4>${text}`;
      }
    }
    if (spot && current === 'spot') {
      picked.spot = spot.dataset.spot as SpotId;
      playSpot();
    }
  });

  const windSlider = query<HTMLInputElement>(section('wind'), '[data-wind]');
  windSlider.addEventListener('input', () => {
    const speed = Number(windSlider.value);
    showWind(speed);
    windDemo.pattern = steady(speed, { g: 0.12 });
    if (current === 'wind') {
      player.sim.wind.mean = mph(speed);
    }
  });

  bindHolds(section('climb'), held);
  bindHolds(section('steer'), held);

  // ---------- first render ----------
  const sections = CHAPTER_IDS.map(section);
  nav.innerHTML = sections
    .map((s) => `<li><a href="#${s.id}" title="${s.dataset.title}" aria-label="${s.dataset.title}"></a></li>`)
    .join('');
  query(document, '[data-sources]').innerHTML = sourcesHtml();
  showStyle(picked.style);
  showWind(10);

  // ---------- scroll wiring ----------
  ScrollTrigger.config({ ignoreMobileResize: true });
  const triggers = CHAPTER_IDS.map((id, i) => ({
    id,
    trigger: ScrollTrigger.create({
      trigger: sections[i],
      start: 'top center',
      end: 'bottom center',
      onToggle(self) {
        if (self.isActive) {
          pending = id;
        }
      },
    }),
  }));
  // Toggles can be missed when the browser restores a scroll position, so re-check after refreshes and when scrolling stops.
  const sync = () => {
    pending = triggers.find(({ trigger }) => trigger.isActive)?.id ?? pending;
  };
  ScrollTrigger.addEventListener('refresh', sync);
  ScrollTrigger.addEventListener('scrollEnd', sync);
  // oxlint-disable-next-line promise/prefer-await-to-then -- nothing should wait for the fonts
  document.fonts.ready.then(() => ScrollTrigger.refresh());
  sync();

  // ---------- per frame ----------
  function showReadouts(sim: Sim) {
    const set = (name: string, text: string | number) => {
      const el = inChapter(`[data-readout="${name}"]`);
      if (el) {
        el.textContent = String(text);
      }
    };
    set('alt', altitude(sim));
    set('line', lineOut(sim));
    set('wind', `${Math.round(toMph(sim.w.speed))} mph`);
    if (!isDualLine(sim)) {
      return;
    }
    const n = twists(sim);
    set('zone', zone(sim));
    set('twists', n);
    // Uneven lines don't crash on their own: the kite just keeps looping and twisting the lines.
    if (current === 'crash' && picked.crash === 'unequal' && sim.mode === 'flying') {
      const result = inChapter('[data-result]');
      if (result) {
        result.innerHTML = `<b>Result:</b> hands level, yet the kite keeps turning toward the shorter line: <b>${n}</b> line twist${n === 1 ? '' : 's'} so far.`;
      }
    }
  }

  function demoFrame(chapter: Chapter, dt: number, t: number) {
    player.update(dt, t);
    readoutWait -= dt;
    if (readoutWait <= 0) {
      readoutWait = READOUT_INTERVAL;
      showReadouts(player.sim);
    }
    world.update(player.sim, dt, t, {
      display: chapter.display ? { pos: displayPosition(chapter.display()) } : null,
      follow: !chapter.shot,
      helper: player.helperAt,
    });
  }

  return {
    relayout,
    frame(dt: number, t: number) {
      if (pending && pending !== current) {
        enter(pending);
      }
      pending = null;
      if (current === 'sim') {
        simulator.frame(world, dt, t);
      } else if (current) {
        demoFrame(chapters[current], dt, t);
      }
    },
    /** The flight on screen. */
    get sim() {
      return current === 'sim' ? simulator.sim : player.sim;
    },
  };
}
