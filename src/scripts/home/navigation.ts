// Moving between chapters: buttons, rail, keys, wheel, swipe, URL hash and auto-play all end up in go().
import { byId, prefersReducedMotion } from '~/lib/dom';
import { clamp } from '~/lib/math';

import { CHAPTERS } from './chapters';
import { onSwipe, onWheelStep } from './gestures';
import { announce } from './live';
import type { Panel } from './panel';
import type { Pickers } from './pickers';
import { createRail } from './rail';
import type { Sheet } from './sheet';
import type { Stage } from './stage';
import { LAST, chapter, chapterIndex, setChapterIndex } from './state';

const AUTO_PLAY_MS = 7000;
const ARROWS: Record<string, number | undefined> = { ArrowLeft: -1, ArrowRight: 1 };

interface Parts {
  stage: Stage | null;
  panel: Panel;
  pickers: Pickers;
  sheet: Sheet;
}

const indexFromHash = () => {
  const id = location.hash.slice(1);
  return Math.max(
    0,
    CHAPTERS.findIndex((ch) => ch.id === id)
  );
};

export function startNavigation({ stage, panel, pickers, sheet }: Parts) {
  const reduced = prefersReducedMotion();
  const prev = byId<HTMLButtonElement>('prevBtn');
  const next = byId<HTMLButtonElement>('nextBtn');
  const auto = byId<HTMLButtonElement>('autoBtn');
  const rail = createRail((i) => go(i));
  let autoTimer = 0;

  function go(to: number, { keepAuto = false } = {}) {
    const index = clamp(to, 0, LAST);
    if (index === chapterIndex()) {
      return;
    }
    const first = chapterIndex() < 0;
    sheet.close();
    if (!keepAuto) {
      setAuto(false);
    }
    setChapterIndex(index);
    const ch = chapter();
    history.replaceState(null, '', `#${ch.id}`);
    document.title = `${ch.title} — Whirleebird`;
    rail.mark(index);
    prev.disabled = index === 0;
    next.disabled = index === LAST;
    if (!first) {
      announce(`Chapter ${index + 1} of ${CHAPTERS.length}: ${ch.title}`);
    }
    pickers.sync();
    panel.show(reduced || first);
    stage?.enter(ch, reduced || first);
  }
  const move = (step: number, options?: { keepAuto: boolean }) => go(chapterIndex() + step, options);

  function setAuto(on: boolean) {
    clearInterval(autoTimer);
    autoTimer = 0;
    if (on && !reduced && chapterIndex() < LAST) {
      autoTimer = window.setInterval(() => {
        if (chapterIndex() < LAST) {
          move(1, { keepAuto: true });
        } else {
          setAuto(false);
        }
      }, AUTO_PLAY_MS);
    }
    auto.setAttribute('aria-pressed', String(autoTimer !== 0));
  }
  const toggleAuto = () => setAuto(autoTimer === 0);

  auto.disabled = reduced; // reduced motion: no auto-play
  auto.addEventListener('click', toggleAuto);
  prev.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  addEventListener('hashchange', () => go(indexFromHash()));

  /** Returns whether the key did something. */
  function handleKey({ key }: KeyboardEvent, target: Element | null) {
    const arrow = ARROWS[key];
    if (arrow) {
      if (target?.closest('[role="radiogroup"]')) {
        return false;
      } // arrows move within the group
      if (sheet.isOpen()) {
        sheet.turnPage(arrow);
      } else {
        move(arrow);
      }
    } else if (key === 'Home') {
      go(0);
    } else if (key === 'End') {
      go(LAST);
    } else if (key === 'p' || key === 'P') {
      toggleAuto();
    } else {
      return false;
    }
    return true;
  }
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) {
      return;
    }
    if (e.key === 'Escape') {
      sheet.close();
      return;
    }
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest('input, select, textarea')) {
      return;
    }
    if (handleKey(e, target)) {
      e.preventDefault();
    }
  });

  onWheelStep((step) => {
    if (!sheet.isOpen()) {
      move(step);
    }
  });
  // On the stage a drag turns the kite.
  onSwipe(byId('page'), '.stage, .sheet, input, select', (step) => move(step));

  go(indexFromHash());
}
