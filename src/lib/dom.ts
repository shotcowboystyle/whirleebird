/** The markup and the scripts ship together, so a missing element is a bug: fail loudly instead of returning null. */
export const query = <T extends Element = HTMLElement>(root: ParentNode, selector: string): T => {
  const el = root.querySelector<T>(selector);
  if (!el) {
    throw new Error(`Missing element: ${selector}`);
  }
  return el;
};

export const byId = <T extends Element = HTMLElement>(id: string): T => query<T>(document, `#${id}`);

/** Every supported browser can draw in 2D, so a missing context is a bug. */
export const context2d = (canvas: HTMLCanvasElement) => {
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('No 2D canvas context');
  }
  return context;
};

/** The closest matching ancestor of an event's target, or null. */
export const closest = <T extends Element = HTMLElement>(event: Event, selector: string): T | null =>
  event.target instanceof Element ? event.target.closest<T>(selector) : null;

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
