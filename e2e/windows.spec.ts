import { expect, test } from '@playwright/test';
import { chooseSampleAndAnalyze, makeImage, startSession } from './helpers';

test.describe('Windows 11 (simulation in sample mode)', () => {
  test('Windows is the default platform and shows only Windows goals', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByLabel('Windows 11', { exact: true })).toBeChecked();
    await expect(page.getByLabel('Make the mouse pointer bigger')).toBeVisible();
    await expect(page.getByLabel('Turn on and use Magnifier')).toBeVisible();
    await expect(page.getByLabel('Turn the flashlight on or off')).toHaveCount(0);
    await page.getByLabel('iPhone', { exact: true }).check();
    await expect(page.getByLabel('Turn the flashlight on or off')).toBeVisible();
    await expect(page.getByLabel('Make the mouse pointer bigger')).toHaveCount(0);
  });

  test('text size: accessibility screen -> Microsoft-sourced draft step', async ({ page }) => {
    await startSession(page, 'Make text bigger', 'Windows 11');
    await chooseSampleAndAnalyze(page, 'Accessibility');
    await expect(page.getByText('Click "Text size".')).toBeVisible();
    await expect(page.getByRole('link', { name: /Microsoft Support/ })).toHaveAttribute('href', /^https:\/\/support\.microsoft\.com\//);
    await expect(page.getByText(/draft and has not been verified on a real device/i)).toBeVisible();
  });

  test('pop-up check on a fake support pop-up stops and links the Microsoft scam page', async ({ page }) => {
    await startSession(page, 'Check a pop-up or warning on the screen', 'Windows 11');
    await chooseSampleAndAnalyze(page, 'Fake support pop-up');
    await expect(page.getByRole('heading', { name: /Stop\. Do not continue/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /tech support scams/i })).toHaveAttribute('href', /support\.microsoft\.com/);
  });

  test('a stale answer cannot overwrite a newer session', async ({ page }) => {
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    await page.route('**/api/analyze', async (route) => { await gate; await route.continue(); });
    await startSession(page, 'Make text bigger', 'Windows 11');
    await chooseSampleAndAnalyze(page, 'Accessibility');
    await page.getByRole('button', { name: 'Start over', exact: true }).click();
    release();
    await page.waitForTimeout(800);
    await expect(page.getByText('Click "Text size".')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /Pick|What|goal|help/i }).first()).toBeVisible();
  });

  test('pasting an image from the clipboard loads it into the Privacy Shield', async ({ page }) => {
    await startSession(page, 'Make text bigger', 'Windows 11');
    const png = await makeImage(page, 400, 300, 'png', "g.fillStyle='#2468ac';g.fillRect(0,0,w,h);");
    await page.evaluate((b64) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const dt = new DataTransfer(); dt.items.add(new File([bytes], 'p.png', { type: 'image/png' }));
      document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    }, png.toString('base64'));
    await expect(page.getByLabel('left (%)')).toBeVisible();
  });
});
