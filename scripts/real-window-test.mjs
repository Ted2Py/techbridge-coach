// STUDENT-DRIVEN test with the REAL browser picker. This script automates NOTHING: no auto-select, no clicks, no screenshots, no saved frames.
// It only opens Chrome on the live app and logs what /api/coach answered (kind, step text, whether a target box came back), never the image.
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1280,860'] });
const ctx = await browser.newContext({ viewport: null });
const page = await ctx.newPage();
page.on('response', async (r) => {
  if (!r.url().endsWith('/api/coach')) return;
  try { const j = await r.json(); console.log(new Date().toLocaleTimeString(), 'coach:', j.kind, j.status ?? '', '|', (j.nextAction ?? j.instruction ?? j.message ?? '').slice(0, 120), '| target:', j.target ? j.target.box.join(',') : 'none'); } catch { console.log('coach: status', r.status()); }
});
await page.goto(process.env.APP_URL ?? 'http://localhost:3000');
console.log('Chrome is open. Waiting for you; close the window when finished.');
await new Promise((res) => browser.on('disconnected', res));
console.log('Browser closed.');
