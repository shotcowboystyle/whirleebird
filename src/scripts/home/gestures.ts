const WHEEL_QUIET_MS = 220;
const MIN_WHEEL = 4;
const MIN_SWIPE_PX = 50;

/** One step per wheel gesture. The lock holds until the wheel has been quiet for a moment, so trackpad inertia can't skip chapters. */
export function onWheelStep(step: (direction: number) => void) {
  let quietTimer = 0;
  addEventListener(
    'wheel',
    (e) => {
      const locked = quietTimer !== 0;
      clearTimeout(quietTimer);
      quietTimer = window.setTimeout(() => {
        quietTimer = 0;
      }, WHEEL_QUIET_MS);
      const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (!locked && Math.abs(d) >= MIN_WHEEL && !e.ctrlKey) {
        step(Math.sign(d));
      }
    },
    { passive: true }
  );
}

/** Horizontal swipe on touch, anywhere but the elements matching `except`. */
export function onSwipe(area: HTMLElement, except: string, step: (direction: number) => void) {
  let start: { x: number; y: number } | null = null;
  area.addEventListener('pointerdown', (e) => {
    const allowed = e.pointerType === 'touch' && !(e.target as Element).closest(except);
    start = allowed ? { x: e.clientX, y: e.clientY } : null;
  });
  area.addEventListener('pointerup', (e) => {
    if (!start) {
      return;
    }
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    start = null;
    if (Math.abs(dx) > MIN_SWIPE_PX && Math.abs(dx) > 1.5 * Math.abs(dy)) {
      step(-Math.sign(dx));
    }
  });
  area.addEventListener('pointercancel', () => {
    start = null;
  });
}
