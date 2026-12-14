import { test } from '@playwright/test';
import { chooseSampleAndAnalyze } from './helpers';

// Only runs when SHOTS=1. Writes docs/screenshots/*.png of the main workflow (sample mode, synthetic screens).
test.skip(!process.env.SHOTS, 'set SHOTS=1 to capture screenshots');

for (const [name, viewport] of [['desktop', { width: 1180, height: 800 }], ['mobile', { width: 390, height: 844 }]] as const) {
  test(`capture ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const shot = (n: string) => page.screenshot({ path: `docs/screenshots/${name}-${n}.png`, fullPage: true });
    await page.goto('/');
    await shot('1-goal');
    await page.getByRole('button', { name: 'Continue to screenshot' }).click();
    await page.getByRole('button', { name: 'Settings home' }).click();
    await page.getByRole('button', { name: /Create sanitized preview/ }).click();
    await page.getByAltText(/exact sanitized image/).waitFor({ timeout: 20_000 });
    await shot('2-privacy-shield');
    await page.getByLabel(/I have permission/).check();
    await page.getByLabel(/shows no passwords/).check();
    await page.getByRole('button', { name: 'Analyze this screen' }).click();
    await page.getByText('Tap "Display & Brightness".').waitFor();
    await shot('3-guide');
    await page.getByRole('button', { name: 'Goal achieved' }).click();
    await page.getByLabel('With a hint').check();
    await shot('4-teach-back');
    await page.getByRole('button', { name: 'Start a new session' }).click();
    await page.getByRole('button', { name: 'Continue to screenshot' }).click();
    await chooseSampleAndAnalyze(page, 'Fake support warning');
    await page.getByRole('heading', { name: /Stop\./ }).waitFor();
    await shot('5-safety-stop');
    await page.getByRole('button', { name: 'Start over' }).click();
    await page.getByRole('button', { name: 'Continue to screenshot' }).click();
    await chooseSampleAndAnalyze(page, 'Blurry / unrelated');
    await page.getByRole('heading', { name: /little more/ }).waitFor();
    await shot('6-clarify');
  });
}
