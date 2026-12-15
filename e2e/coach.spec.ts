import { expect, test } from '@playwright/test';
import { askWithSample } from './helpers';

test('home is a natural-language ask, not a wizard', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByPlaceholder(/What would you like to do/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Add a screenshot/ })).toBeVisible();
  await expect(page.getByText(/draft|metric/i)).toHaveCount(0);
});

test('sample mode: a free-text question with a sample screen gets a labeled step', async ({ page }) => {
  await askWithSample(page, "I can't read the small words on my screen", 'Windows', 'Accessibility');
  await expect(page.getByRole('heading', { name: /Text size/i }).first().or(page.getByText(/Text size/i).first())).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/sample/i).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'I did it' })).toBeVisible();
});

test('a fake support pop-up stops instead of coaching', async ({ page }) => {
  await askWithSample(page, 'Is this okay to click?', 'Windows', 'Fake support');
  await expect(page.getByText(/Do not tap, call, or reply|Do not click, call/i).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'I did it' })).toHaveCount(0);
});

