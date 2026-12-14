// Companion + spotlight screenshots with LIVE Gemini on a SYNTHETIC canvas "screen". The Document PiP window is replaced by a normal popup
// This drives Chrome's REAL Document Picture-in-Picture window (340x420 requested). Nothing real is captured.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
async function approve(p) {
  await p.getByAltText(/exact sanitized image/).waitFor({ timeout: 20000 });
  const cb = p.getByLabel(/I understand this picture will be sent/);
  if (await cb.count()) await cb.check();
}
const url = process.env.APP_URL ?? 'http://localhost:3000';
const img = (n) => 'data:image/png;base64,' + readFileSync(`public/demo/${n}.png`).toString('base64');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
await page.addInitScript((first) => {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
  const g = c.getContext('2d'); const im = new Image();
  const draw = (src) => { im.onload = () => g.drawImage(im, 0, 0, 1280, 720); im.src = src; };
  draw(first); window.__setFrame = draw;
  setInterval(() => { if (im.complete) g.drawImage(im, 0, 0, 1280, 720); }, 100);
  navigator.mediaDevices.getDisplayMedia = async () => c.captureStream(10);
}, img('wifi-flyout'));
await page.goto(url);
await page.getByRole('textbox').first().fill('I want to get on the internet at home');
await page.getByRole('button', { name: 'Share my screen' }).click();
await page.getByRole('heading', { name: 'What do you want to share?' }).waitFor();
await page.screenshot({ path: 'docs/screenshots/gate-c-18-share-choice.png' });
await page.getByRole('button', { name: 'Share one window' }).click();
await approve(page);
await page.getByRole('button', { name: 'Use this screenshot' }).click();
await page.getByRole('button', { name: 'Get help' }).click();
await page.locator('h2#next-h').waitFor({ timeout: 60000 });
console.log('step 1:', await page.locator('#next-h + p').innerText(), '| box:', await page.getByTestId('spotlight-box').getAttribute('data-box').catch(() => 'none'));
await page.screenshot({ path: 'docs/screenshots/gate-c-14-spotlight-main.png' });
const popP = page.waitForEvent('popup');
await page.getByRole('button', { name: 'Open floating companion' }).click();
const pop = await popP;
await pop.waitForSelector('[data-testid=companion]');
await pop.setViewportSize({ width: 340, height: 420 }).catch((e) => console.log('viewport:', e.message.slice(0, 80)));
await pop.screenshot({ path: 'docs/screenshots/gate-c-15-companion.png' });
await pop.getByRole('button', { name: /Show me/ }).click();
await pop.screenshot({ path: 'docs/screenshots/gate-c-15b-companion-show-me.png' });
console.log('companion size:', await pop.evaluate(() => `${innerWidth}x${innerHeight}`));
await page.evaluate((d) => window.__setFrame(d), img('wifi-networks'));
await page.waitForTimeout(600);
await pop.getByRole('button', { name: "I'm done" }).click();
await approve(pop);
await pop.screenshot({ path: 'docs/screenshots/gate-c-16-companion-privacy-review.png' });
await pop.getByRole('button', { name: 'Send this screenshot' }).click();
await pop.locator('#c-next').waitFor({ timeout: 60000 });
console.log('step 2:', await pop.locator('#c-next + p').innerText());
await pop.screenshot({ path: 'docs/screenshots/gate-c-17-companion-step2.png' });
// a legitimate sign-in screen: pause, then continue
await page.evaluate((d) => window.__setFrame(d), img('signin'));
await page.waitForTimeout(600);
await pop.getByRole('button', { name: "I'm done" }).click();
await approve(pop);
await pop.getByRole('button', { name: 'Send this screenshot' }).click();
await pop.locator('#c-next').waitFor({ timeout: 60000 });
console.log('sign-in:', await pop.locator('#c-next + p').innerText());
await pop.screenshot({ path: 'docs/screenshots/gate-c-19-private-step.png' });
await browser.close();
