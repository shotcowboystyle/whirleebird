import { expect, test } from '@playwright/test';

import { disableWebGL, watchErrors } from './helpers';

test.describe('Simulator', () => {
  test('launches and lets line out from the keyboard', async ({ page }) => {
    const expectNoErrors = watchErrors(page);
    await page.goto('/simulator.html');
    await expect(page.locator('[data-hud="warn"]')).toHaveText('Press Launch to fly.');
    await page.getByRole('button', { name: 'Launch from the hand' }).click();
    await expect(page.locator('[data-hud="warn"]')).not.toHaveText('Press Launch to fly.');
    await page.locator('body').click({ position: { x: 640, y: 20 } });
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await page.keyboard.down('ArrowDown');
    await expect(page.locator('[data-hold="out"]')).toHaveClass(/active/);
    await expect(async () => {
      expect(Number.parseInt((await page.locator('[data-hud="line"]').textContent()) ?? '', 10)).toBeGreaterThan(20);
    }).toPass();
    await page.keyboard.up('ArrowDown');
    await expect(page.locator('[data-hold="out"]')).not.toHaveClass(/active/);
    expectNoErrors();
  });

  test('settings update readouts and swap in dual-line controls', async ({ page }) => {
    await page.goto('/simulator.html');
    await page.locator('[data-cfg="mean"]').fill('18');
    await expect(page.locator('[data-cfg-out="mean"]')).toHaveText('18 mph');
    await page.locator('[data-cfg="pattern"]').selectOption('strong');
    await expect(page.locator('[data-cfg-out="mean"]')).toHaveText('21 mph');
    await expect(page.locator('[data-hold="left"]')).toBeHidden();
    await page.locator('[data-cfg="kite"]').selectOption('sport');
    await expect(page.locator('[data-hold="left"]')).toBeVisible();
    await expect(page.locator('[data-hold="out"]')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Launch (step back)' })).toBeVisible();
  });

  test('a failed flight shows why, and Try again relaunches', async ({ page }) => {
    await page.goto('/simulator.html');
    await page.locator('[data-cfg="mean"]').fill('0');
    await page.getByRole('button', { name: 'Launch from the hand' }).click();
    const card = page.getByRole('alertdialog');
    await expect(card).toContainText('Too little wind', { timeout: process.env.CI ? 90_000 : 20_000 });
    await card.getByRole('button', { name: 'Try again' }).click();
    await expect(card).toBeHidden();
  });

  test('says so without WebGL', async ({ page }) => {
    await disableWebGL(page);
    await page.goto('/simulator.html');
    await expect(page.getByText('The simulator needs WebGL.')).toBeVisible();
  });
});
