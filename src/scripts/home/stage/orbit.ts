import { gsap } from 'gsap';

import { TAU, clamp } from '~/lib/math';

/** The same angle, within half a turn of zero. */
export const wrapAngle = (a: number) => a - TAU * Math.round(a / TAU);

/** Drag to orbit: free yaw, limited pitch; eases back to the chapter's framing on release. */
export function createOrbit(el: HTMLElement, reduced: boolean) {
  const orbit = { yaw: 0, pitch: 0 };
  let drag: { x: number; y: number } | null = null;

  el.addEventListener('pointerdown', (e) => {
    if (e.target instanceof Element && e.target.closest('button, a')) {
      return;
    }
    gsap.killTweensOf(orbit);
    drag = { x: e.clientX, y: e.clientY };
    el.setPointerCapture(e.pointerId);
    el.classList.add('drag', 'moved');
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag) {
      return;
    }
    orbit.yaw -= (e.clientX - drag.x) * 0.008;
    orbit.pitch = clamp(orbit.pitch + (e.clientY - drag.y) * 0.006, -0.35, 0.35);
    drag = { x: e.clientX, y: e.clientY };
  });
  const release = () => {
    if (!drag) {
      return;
    }
    drag = null;
    el.classList.remove('drag');
    orbit.yaw = wrapAngle(orbit.yaw);
    gsap.to(orbit, { yaw: 0, pitch: 0, duration: reduced ? 0 : 1.1, ease: 'power3.out' });
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);

  return orbit;
}
