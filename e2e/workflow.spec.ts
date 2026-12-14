import { expect, test } from '@playwright/test';
import { chooseSampleAndAnalyze, startSession, goToConfirm } from './helpers';

test.describe('sample-mode workflow (simulation)', () => {
  test('happy path: goal -> sample -> shield -> guide -> teach-back', async ({ page }) => {
    await startSession(page);
    await expect(page.getByText(/SAMPLE MODE/)).toBeVisible();
    await chooseSampleAndAnalyze(page, 'Settings home');
    await expect(page.getByText('Tap "Display & Brightness".')).toBeVisible();
    await expect(page.getByText(/Sample mode result \(a simulation/)).toBeVisible();
    await expect(page.getByText(/draft and has not been verified/)).toBeVisible();
    await expect(page.getByRole('link', { name: /Apple Support/ })).toHaveAttribute('href', /^https:\/\/support\.apple\.com\//);
    await expect(page.getByAltText('The sanitized screenshot that was analyzed')).toBeVisible();
    await goToConfirm(page);
    await page.getByLabel('With a hint').check();
    await expect(page.getByText(/Teach-back: With a hint/)).toBeVisible();
    await expect(page.getByText(/not certified by AI/)).toBeVisible();
  });

  test('repeat-step loop asks for a new screenshot and never assumes success', async ({ page }) => {
    await startSession(page);
    await chooseSampleAndAnalyze(page, 'Settings home');
    await page.getByRole('button', { name: 'Learner tried it' }).click();
    await expect(page.getByText(/never assumes the last step worked/)).toBeVisible();
    await chooseSampleAndAnalyze(page, 'Display & Brightness');
    await expect(page.getByText('Tap "Text Size".')).toBeVisible();
  });

  test('safety stop replaces the coaching UI and offers no step actions', async ({ page }) => {
    await startSession(page);
    await chooseSampleAndAnalyze(page, 'Fake support warning');
    await expect(page.getByRole('heading', { name: /Stop\. Do not continue/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Learner tried it' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Ready for practice' })).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText(/\d{3}[- ]\d{4}/);
  });

  test('unclear screen asks for clarification', async ({ page }) => {
    await startSession(page);
    await chooseSampleAndAnalyze(page, 'Blurry / unrelated');
    await expect(page.getByRole('heading', { name: /little more to help safely/ })).toBeVisible();
  });

  test('wrong-goal screen is never turned into a tap', async ({ page }) => {
    await startSession(page);
    await chooseSampleAndAnalyze(page, 'Control Center, flashlight off');
    await expect(page.getByRole('heading', { name: /little more to help safely/ })).toBeVisible();
    await expect(page.getByText(/Tap the flashlight/)).toHaveCount(0);
  });

  test('flashlight goal asks on/off and picks the right step', async ({ page }) => {
    await page.goto('/'); await page.getByLabel('iPhone', { exact: true }).check();
    await page.getByLabel('Turn the flashlight on or off').check();
    await page.getByLabel('Turn it off').check();
    await page.getByRole('button', { name: 'Continue to screenshot' }).click();
    await chooseSampleAndAnalyze(page, 'Control Center, flashlight on');
    await expect(page.getByText('Tap the flashlight button to turn the flashlight off.')).toBeVisible();
  });

  test('each new task has a working first step', async ({ page }) => {
    for (const [goal, text] of [['Turn on bold text', 'Tap "Display & Brightness".'], ['Adjust brightness', 'Tap "Display & Brightness".'], ['Switch to Dark Mode', 'Tap "Display & Brightness".']] as const) {
      await startSession(page, goal);
      await chooseSampleAndAnalyze(page, 'Settings home');
      await expect(page.getByText(text)).toBeVisible();
    }
  });

  test('risky typed clarification stops before analysis', async ({ page }) => {
    await page.goto('/'); await page.getByLabel('iPhone', { exact: true }).check();
    await page.getByText('Add a note (optional)').click();
    await page.getByLabel(/Anything else to add/).fill('they asked me to read out a verification code');
    await page.getByRole('button', { name: 'Continue to screenshot' }).click();
    await chooseSampleAndAnalyze(page, 'Settings home');
    await expect(page.getByRole('heading', { name: /Stop\. Do not continue/ })).toBeVisible();
  });

  test('sample-mode server refuses arbitrary images even with a valid sample label (spoofing)', async ({ request }) => {
    const res = await request.post('/api/analyze', { multipart: { goal: 'text-size', consent: 'true', sampleId: 'settings-home', image: { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) } } });
    expect(res.status()).toBe(400);
  });
});
