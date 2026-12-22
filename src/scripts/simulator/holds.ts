import type { SimInput } from '~/sim/types';

type Hold = 'in' | 'out' | 'pump' | 'left' | 'right';
/** Which controls are held down right now, by pointer or keyboard. */
export type Held = Partial<Record<Hold, boolean>>;

const KEYS: Record<string, Hold | undefined> = {
  ArrowDown: 'out',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'in',
  KeyA: 'left',
  KeyD: 'right',
  KeyS: 'out',
  KeyW: 'in',
  Space: 'pump',
};

export const releaseAll = (held: Held) => {
  for (const key of Object.keys(held) as Hold[]) {
    held[key] = false;
  }
};

/** Press-and-hold buttons ([data-hold]) set held[key] while pressed (pointer or keyboard). */
export function bindHolds(root: HTMLElement, held: Held) {
  for (const el of root.querySelectorAll<HTMLElement>('[data-hold]')) {
    const key = el.dataset.hold as Hold;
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
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      el.addEventListener(ev, off);
    }
    el.addEventListener('keydown', (e) => {
      if (e.key !== ' ' && e.key !== 'Enter') {
        return;
      }
      e.preventDefault();
      on();
    });
    el.addEventListener('keyup', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        off();
      }
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  addEventListener('blur', () => {
    releaseAll(held);
    for (const b of root.querySelectorAll('.hold.active')) {
      b.classList.remove('active');
    }
  });
}

/** Page-wide flying keys (arrows, WASD, space); they work the same held state as the buttons. */
export function bindHoldKeys(root: HTMLElement, held: Held, isActive: () => boolean) {
  const onKey = (down: boolean) => (e: KeyboardEvent) => {
    const key = KEYS[e.code];
    const inControl = e.target instanceof Element && e.target.closest('input, select, textarea, button');
    if (!isActive() || !key || inControl) {
      return;
    }
    e.preventDefault();
    held[key] = down;
    root.querySelector(`[data-hold="${key}"]`)?.classList.toggle('active', down);
  };
  addEventListener('keydown', onKey(true));
  addEventListener('keyup', onKey(false));
}

export const holdInput = (held: Held): Required<SimInput> => ({
  reel: (held.in ? 1 : 0) - (held.out ? 1 : 0),
  pump: !!held.pump,
  steer: (held.right ? 1 : 0) - (held.left ? 1 : 0),
});
