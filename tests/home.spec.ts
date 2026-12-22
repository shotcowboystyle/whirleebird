import { expect, test } from '@playwright/test';

import { disableWebGL, watchErrors } from './helpers';

test.describe('Home', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('moves between chapters with buttons and keys', async ({ page }) => {
    const expectNoErrors = watchErrors(page);
    await page.goto('/');
    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toHaveText('Learn to fly a kite');
    await expect(page.getByRole('button', { name: 'Previous chapter' })).toBeDisabled();

    await page.getByRole('button', { name: 'Next chapter' }).click();
    await expect(heading).toHaveText('Meet the kite');
    await expect(page).toHaveURL(/#anatomy$/);
    await expect(page).toHaveTitle('Meet the kite — Whirleebird');

    await page.keyboard.press('End');
    await expect(heading).toHaveText('Land and pack up');
    await expect(page.getByRole('button', { name: 'Next chapter' })).toBeDisabled();
    await page.keyboard.press('ArrowLeft');
    await expect(heading).toHaveText('Tangles and knots');
    await page.keyboard.press('Home');
    await expect(heading).toHaveText('Learn to fly a kite');
    expectNoErrors();
  });

  test('every chapter opens from its hash without errors', async ({ page }) => {
    const expectNoErrors = watchErrors(page);
    await page.goto('/');
    const dots = page.getByRole('navigation', { name: 'Chapters' }).getByRole('button');
    await expect(dots).toHaveCount(13);
    const ids = [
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
    ];
    for (const [i, id] of ids.entries()) {
      await page.evaluate((hash) => {
        location.hash = hash;
      }, id);
      await expect(dots.nth(i + 1)).toHaveAttribute('aria-current', 'step');
      await expect(page.locator('#line1')).not.toBeEmpty();
    }
    expectNoErrors();
  });

  test('one wheel gesture moves one chapter', async ({ page }) => {
    await page.goto('/');
    await page.mouse.move(200, 200);
    for (let i = 0; i < 5; i++) {
      await page.mouse.wheel(0, 60);
    }
    await expect(page).toHaveURL(/#anatomy$/);
    await page.waitForTimeout(400);
    await expect(page).toHaveURL(/#anatomy$/);
  });

  test('chapter controls update the copy', async ({ page }) => {
    await page.goto('/#wind');
    await page.getByRole('slider').fill('20');
    await expect(page.locator('#line1')).toContainText('20 mph · Force 5');

    await page.goto('/#launch');
    await page.getByRole('combobox').selectOption('solo');
    await expect(page.locator('#line1')).toContainText('Solo:');

    await page.goto('/#steer');
    await page.getByRole('radio', { name: 'Loop' }).click();
    await expect(page.locator('#line1')).toContainText('Hold one hand back');
    await expect(page.locator('#kiteName')).toHaveText('sport');

    await page.goto('/#spot');
    await page.getByRole('radio', { name: 'Spot C' }).click();
    await expect(page.locator('#line1')).toContainText('Never fly over roads');

    await page.goto('/#anatomy');
    await page.getByRole('radio', { name: 'Spine' }).click();
    await expect(page.locator('#line1')).toContainText('stiff vertical spar');
  });

  test('kite and sail choices survive a reload', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('radio', { name: 'Box / cellular' }).click();
    await page.getByRole('radio', { name: 'Chevron' }).click();
    await page.reload();
    await expect(page.locator('#kiteName')).toHaveText('box');
    await expect(page.locator('#sailName')).toHaveText('Chevron');
    await page.getByRole('radio', { name: 'Box / cellular' }).press('ArrowRight');
    await expect(page.locator('#kiteName')).toHaveText('parafoil');
  });

  test('details open, page and close with focus returned', async ({ page }) => {
    await page.goto('/#styles');
    const button = page.locator('#detailsBtn');
    const sheet = page.getByRole('dialog');
    await button.click();
    await expect(sheet).toBeVisible();
    await expect(page.locator('#pgNum')).toHaveText(/^1 \/ \d+$/);
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#pgNum')).toHaveText(/^2 \/ \d+$/);
    await expect(page).toHaveURL(/#styles$/);
    await expect(page.locator('#sheetClassic')).toHaveAttribute('href', '/classic.html#styles');
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  test('still reads and navigates without WebGL', async ({ page }) => {
    await disableWebGL(page);
    await page.goto('/');
    await expect(page.getByText('The 3D kite needs WebGL.')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Meet the kite');
  });
});

test('auto-play turns on and off with motion allowed', async ({ page }) => {
  await page.goto('/');
  const auto = page.getByRole('button', { name: 'Auto-play' });
  await page.keyboard.press('p');
  await expect(auto).toHaveAttribute('aria-pressed', 'true');
  await auto.click();
  await expect(auto).toHaveAttribute('aria-pressed', 'false');
});

test('dragging the stage does not change chapter', async ({ page }) => {
  await page.goto('/');
  const box = (await page.locator('#stage').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2);
  await expect(page.locator('#stage')).toHaveClass(/drag/);
  await page.mouse.up();
  await expect(page.locator('#stage')).not.toHaveClass(/\bdrag\b/);
  await expect(page).toHaveURL(/#hero$/);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('points to the classic guide', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Open the classic guide' })).toBeVisible();
  });
});
