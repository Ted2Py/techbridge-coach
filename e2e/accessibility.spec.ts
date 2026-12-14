import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { askWithSample, chooseSampleAndAnalyze, finishToConfirm } from './helpers';

async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
}

test('no automated accessibility violations on every screen', async ({ page }) => {
  await page.goto('/');
  expect(await axe(page), 'home').toEqual([]);
  await askWithSample(page, "I can't read the small words on my screen", 'Windows', 'Accessibility');
  await expect(page.getByRole('button', { name: 'I did it' })).toBeVisible({ timeout: 20_000 });
  expect(await axe(page), 'workspace').toEqual([]);
  await page.getByRole('button', { name: 'I did it' }).click();
  await expect(page.getByRole('heading', { name: 'Privacy Shield' })).toBeVisible();
  expect(await axe(page), 'shield').toEqual([]);
  await chooseSampleAndAnalyze(page, 'Text size page');
  await expect(page.getByRole('button', { name: 'I did it' })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'I did it' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await finishToConfirm(page);
  await expect(page.getByText(/Confirm/i).first()).toBeVisible();
  expect(await axe(page), 'confirm').toEqual([]);
  await page.getByLabel('I did it on my own').check();
  await page.getByRole('button', { name: /take-home skill card/ }).click();
  await expect(page.getByRole('article', { name: /Skill card/ })).toBeVisible();
  expect(await axe(page), 'skill card').toEqual([]);
});

test('stop screen is accessible', async ({ page }) => {
  await askWithSample(page, 'Is this okay to click?', 'Windows', 'Fake support');
  await expect(page.getByRole('heading', { name: /Please stop here/ })).toBeVisible({ timeout: 20_000 });
  expect(await axe(page), 'stop').toEqual([]);
});

test('keyboard only: skip link, question, device choice, send', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
  await page.getByPlaceholder(/What would you like to do/).focus();
  await page.keyboard.type('make the text bigger');
  await page.getByRole('button', { name: 'Get help' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText(/Sample mode needs a sample screen/)).toBeVisible(); // sample mode: a sample screen is required
  await page.getByRole('button', { name: /Add a screenshot/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Privacy Shield' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Privacy Shield' })).toHaveCount(0);
});

test('sensitive-information warning is visible on the home screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#sensitive-note')).toContainText(/passwords/i);
});

test.describe('mobile (375x812)', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });
  test('no horizontal scroll and large touch targets', async ({ page }) => {
    const check = async (label: string) => {
      const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      expect(o.sw, `${label}: horizontal overflow`).toBeLessThanOrEqual(o.cw);
      const small = await page.evaluate(() => [...document.querySelectorAll('button, a[href], input:not([type=hidden])')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && (e as HTMLElement).offsetParent !== null && !['checkbox', 'radio'].includes(e.getAttribute('type') ?? '') && r.height < 40; }).map((e) => (e.textContent || e.getAttribute('id') || e.tagName).trim().slice(0, 30)));
      expect(small, `${label}: small targets`).toEqual([]);
    };
    await page.goto('/'); await check('home');
    await askWithSample(page, "I can't read the small words on my screen", 'Windows', 'Accessibility');
    await expect(page.getByRole('button', { name: 'I did it' })).toBeVisible({ timeout: 20_000 });
    await check('workspace');
  });
});
