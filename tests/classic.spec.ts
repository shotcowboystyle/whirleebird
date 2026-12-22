import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { disableWebGL, watchErrors } from './helpers';

const chapters = [
  'top',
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
  'simulator',
];

test.describe('Classic guide', () => {
  test('has every chapter, a progress dot for each, and the sources', async ({ page }) => {
    const expectNoErrors = watchErrors(page);
    await page.goto('/classic.html');
    for (const id of chapters) {
      await expect(page.locator(`section#${id}`)).toBeAttached();
    }
    await expect(page.locator('.progress a')).toHaveCount(chapters.length);
    await expect(page.locator('[data-sources] li')).toHaveCount(14);
    expectNoErrors();
  });

  test.describe('chapter widgets', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });

    const open = async (page: Page, id: string) => {
      await page.goto(`/classic.html#${id}`);
      await expect(page.locator('.progress a[aria-current]')).toHaveAttribute('href', `#${id}`);
    };

    test('kite style', async ({ page }) => {
      await open(page, 'styles');
      await page.locator('[data-style="box"]').click();
      await expect(page.locator('[data-style-info]')).toContainText('Box / cellular');
    });

    test('wind speed', async ({ page }) => {
      await open(page, 'wind');
      await page.locator('[data-wind]').fill('28');
      await expect(page.locator('[data-beaufort]')).toContainText('Force 6');
    });

    test('launch method', async ({ page }) => {
      await open(page, 'launch');
      await page.locator('[data-launch="solo"]').click();
      await expect(page.getByRole('heading', { name: 'Solo launch' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'From the hand (moderate wind)' })).toBeHidden();
    });

    test('wind pattern', async ({ page }) => {
      await open(page, 'winds');
      await page.locator('[data-pattern="gusty"]').click();
      await expect(page.locator('[data-pattern-info]')).toContainText('Gusty · about 13 mph');
    });

    test('spot marker in the 3D scene', async ({ page }) => {
      await open(page, 'spot');
      await page.locator('[data-spot="B"]').dispatchEvent('click');
      await expect(page.locator('[data-spot-info]')).toContainText('Spot B');
    });

    test('part label in the 3D scene', async ({ page }) => {
      await open(page, 'anatomy');
      await page.locator('[data-part="bridle"]').first().dispatchEvent('click');
      await expect(page.locator('#anatomy [data-part-info]')).toContainText('sets the angle the kite meets the wind');
    });

    test('crash replay reports its result', async ({ page }) => {
      const expectNoErrors = watchErrors(page);
      await open(page, 'crash');
      await page.locator('[data-crash="power-zone"]').click();
      await expect(page.locator('[data-crash-info]')).toContainText('Power-zone dive');
      await expect(page.locator('[data-result]')).toContainText('Result: Power-zone dive', {
        timeout: process.env.CI ? 90_000 : 20_000,
      });
      expectNoErrors();
    });
  });

  test('sound button toggles', async ({ page }) => {
    await page.goto('/classic.html');
    const sound = page.getByRole('button', { name: 'Wind sound' });
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
  });

  test('is a plain article without WebGL', async ({ page }) => {
    await disableWebGL(page);
    await page.goto('/classic.html');
    await expect(page.locator('#scene')).toBeHidden();
    await expect(page.locator('[data-method="dual"]')).toBeVisible();
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the whole guide is readable', async ({ page }) => {
    await page.goto('/classic.html');
    await expect(page.getByRole('heading', { name: 'Land and pack up' })).toBeVisible();
    await expect(page.locator('[data-method="dual"]')).toBeVisible();
    await expect(page.locator('#scene')).toBeHidden();
  });
});
