import { expect, test } from '@playwright/test';
import { chooseSampleAndAnalyze, goToConfirm, makeImage, startSession } from './helpers';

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

  test('full learning session: coach -> practice with a hint -> confirm -> printable skill card', async ({ page }) => {
    await startSession(page, 'Make text bigger', 'Windows 11');
    await chooseSampleAndAnalyze(page, 'Accessibility');
    await expect(page.getByText('Click "Text size".')).toBeVisible();
    await page.getByRole('button', { name: 'Ready for practice' }).click();
    // Practice withholds the answer until a hint is requested.
    await expect(page.getByText('Step 1 of 3')).toBeVisible();
    await expect(page.getByText('Click "Accessibility" in the list on the left.')).toHaveCount(0);
    await page.getByRole('button', { name: 'Show a hint' }).click();
    await page.getByRole('button', { name: 'Show a stronger hint' }).click();
    await expect(page.getByText(/Look for the item called "Accessibility"/)).toBeVisible();
    for (const label of [/Learner finished this step/, /Learner finished this step/, /Finished: learner completed/]) await page.getByRole('button', { name: label }).click();
    await expect(page.getByText(/1 hint\(s\) used, which suggests .With hints./)).toBeVisible();
    await page.getByLabel('With a hint').check();
    await page.getByRole('button', { name: 'Make the take-home skill card' }).click();
    await page.getByLabel(/first name/).fill('Rose');
    const card = page.locator('#skill-card');
    await expect(card).toContainText('Rose');
    await expect(card).toContainText('Help needed: With hints');
    await expect(card).toContainText('DRAFT: these steps have not been verified');
    await expect(card).toContainText('Step 3.');
    await expect(card).toContainText('support.microsoft.com');
  });

  test('plain-words request maps to a supported skill, and unsupported requests are not invented', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Or say it in the learner').fill('the words are too small');
    await page.getByRole('button', { name: 'Find the skill' }).click();
    await expect(page.getByText(/This looks like/)).toContainText('Make text bigger');
    await page.getByLabel('Or say it in the learner').fill('book a flight');
    await page.getByRole('button', { name: 'Find the skill' }).click();
    await expect(page.getByText(/does not have a skill for that yet/)).toBeVisible();
  });
});
