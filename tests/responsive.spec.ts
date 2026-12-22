import { expect, test } from '@playwright/test';

import { expectNoSidewaysScroll } from './helpers';

test.describe('Phone', () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 667 } }); // iPhone SE size

  for (const path of ['/', '/classic.html', '/simulator.html']) {
    test(`${path} fits the screen`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('html')).toHaveClass(/\bjs\b/);
      await expectNoSidewaysScroll(page);
    });
  }

  test('home shows the stage and the controls together', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#stage')).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: 'Next chapter' })).toBeInViewport({ ratio: 1 });
  });

  test('simulator settings start closed', async ({ page }) => {
    await page.goto('/simulator.html');
    await expect(page.locator('.sim-panel')).not.toHaveAttribute('open');
  });
});
