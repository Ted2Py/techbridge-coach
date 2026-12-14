// Screenshots of the screen-share flow against the live app (:3000, live Gemini).
// SAFETY: getDisplayMedia is replaced by a canvas stream that draws a SYNTHETIC demo image. The real screen is never captured here.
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
await page.screenshot({ path: 'docs/screenshots/gate-c-1-home.png' });
await page.getByRole('textbox').first().fill('I want to get on the internet at home');
await page.getByRole('button', { name: 'Share my screen' }).click();
await page.getByRole('button', { name: 'Share one window' }).click();
await page.getByRole('heading', { name: 'Privacy Shield' }).waitFor({ timeout: 20000 });
await page.screenshot({ path: 'docs/screenshots/gate-c-10-share-shield.png' });
await approve(page);
await page.getByRole('button', { name: 'Use this screenshot' }).click();
await page.getByRole('button', { name: 'Get help' }).click();
await page.locator('h2#next-h').waitFor({ timeout: 60000 });
console.log('step 1:', await page.locator('#next-h + p').innerText());
await page.screenshot({ path: 'docs/screenshots/gate-c-11-share-workspace.png' });
await page.evaluate((d) => window.__setFrame(d), img('wifi-networks'));
await page.waitForTimeout(600);
await page.getByRole('button', { name: 'I did it' }).click();
await page.getByRole('heading', { name: 'Privacy Shield' }).waitFor({ timeout: 20000 });
await approve(page);
await page.screenshot({ path: 'docs/screenshots/gate-c-12-share-next-frame.png' });
await page.getByRole('button', { name: 'Send this screenshot' }).click();
await page.locator('h2#next-h').waitFor({ timeout: 60000 });
console.log('step 2:', await page.locator('#next-h + p').innerText());
await page.getByRole('button', { name: 'Stop sharing' }).click();
console.log('indicator gone after stop:', (await page.getByRole('button', { name: 'Stop sharing' }).count()) === 0);
await page.screenshot({ path: 'docs/screenshots/gate-c-13-share-stopped.png' });
await browser.close();
