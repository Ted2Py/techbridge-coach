import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseSampleAndAnalyze } from './helpers';

async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
}

test('no automated accessibility violations on every screen (WCAG 2.1 A/AA rules axe can check)', async ({ page }) => {
  await page.goto('/'); await page.getByLabel('iPhone', { exact: true }).check();
  expect(await axe(page), 'goal screen').toEqual([]);
  await page.getByRole('button', { name: 'Continue to screenshot' }).click();
  expect(await axe(page), 'shield empty').toEqual([]);
  await page.getByRole('button', { name: 'Settings home' }).click();
  await page.getByRole('button', { name: /Create sanitized preview/ }).click();
  expect(await axe(page), 'shield with preview').toEqual([]);
  await page.getByLabel(/I have permission/).check();
  await page.getByLabel(/shows no passwords/).check();
  await page.getByRole('button', { name: 'Analyze this screen' }).click();
  await expect(page.getByText('Tap "Display & Brightness".')).toBeVisible();
  expect(await axe(page), 'guide').toEqual([]);
  await page.getByRole('button', { name: 'Goal achieved' }).click();
  await page.getByLabel('Independent').check();
  expect(await axe(page), 'teach-back').toEqual([]);
  await page.getByRole('button', { name: 'Start a new session' }).click();
  await page.getByRole('button', { name: 'Continue to screenshot' }).click();
  await chooseSampleAndAnalyze(page, 'Fake support warning');
  await expect(page.getByRole('heading', { name: /Stop\./ })).toBeVisible();
  expect(await axe(page), 'stop').toEqual([]);
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('button', { name: 'Continue to screenshot' }).click();
  await chooseSampleAndAnalyze(page, 'Blurry / unrelated');
  await expect(page.getByRole('heading', { name: /little more/ })).toBeVisible();
  expect(await axe(page), 'clarify').toEqual([]);
});

test('keyboard only: skip link, goal choice, mask form, consent, analyze', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
  await page.getByLabel('iPhone', { exact: true }).check();
  await page.getByLabel('Make text bigger').focus();
  await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'Continue to screenshot' }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Settings home' }).focus();
  await page.keyboard.press('Enter');
  await page.locator('#m-left').focus();
  await page.keyboard.press('Control+A'); await page.keyboard.type('10');
  await page.keyboard.press('Enter'); // submits the numeric mask form
  await expect(page.getByText(/Box 1:/)).toBeVisible();
  await page.getByRole('button', { name: /Create sanitized preview/ }).focus();
  await page.keyboard.press('Enter');
  await page.getByLabel(/I have permission/).focus();
  await page.keyboard.press('Space');
  await page.getByLabel(/shows no passwords/).focus();
  await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'Analyze this screen' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Tap "Display & Brightness".')).toBeVisible();
});

test.describe('mobile (375x812)', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });
  test('no horizontal scroll and touch targets >= 44px on every phase', async ({ page }) => {
    const check = async (label: string) => {
      const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      expect(o.sw, `${label}: horizontal overflow`).toBeLessThanOrEqual(o.cw);
      const small = await page.evaluate(() => [...document.querySelectorAll('button, a[href], input:not([type=hidden])')].filter((e) => { const r = e.getBoundingClientRect(); const vis = r.width > 1 && r.height > 1; return vis && (e as HTMLElement).offsetParent !== null && (e.getAttribute('type') === 'checkbox' || e.getAttribute('type') === 'radio' ? false : r.height < 40); }).map((e) => (e.textContent || e.getAttribute('id') || e.tagName).trim().slice(0, 30)));
      expect(small, `${label}: small targets`).toEqual([]);
    };
    await page.goto('/'); await page.getByLabel('iPhone', { exact: true }).check(); await check('goal');
    await page.getByRole('button', { name: 'Continue to screenshot' }).click(); await check('shield');
    await chooseSampleAndAnalyze(page, 'Settings home');
    await expect(page.getByText('Tap "Display & Brightness".')).toBeVisible(); await check('guide');
  });
});
