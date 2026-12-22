import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/** Collects uncaught errors and console errors; call the returned function to assert there were none. */
export const watchErrors = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    // A blocked web font (offline run) is not a site error.
    if (message.type() === 'error' && !message.location().url.includes('fonts.g')) {
      errors.push(message.text());
    }
  });
  return () => expect(errors).toEqual([]);
};

export const disableWebGL = (page: Page) =>
  page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply: (target, canvas, args) =>
        String(args[0]).startsWith('webgl') ? null : Reflect.apply(target, canvas, args),
    });
  });

export const expectNoSidewaysScroll = async (page: Page) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
};
