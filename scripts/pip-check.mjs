// REAL Document Picture-in-Picture in Chrome with SYNTHETIC content only (mocked API, canvas stream). No real screen or window is captured.
import { chromium } from '@playwright/test';
async function approve(p) {
  await p.getByAltText(/exact sanitized image/).waitFor({ timeout: 20000 });
  const cb = p.getByLabel(/I understand this picture will be sent/);
  if (await cb.count()) await cb.check();
}
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=1280,860'] });
const ctx = await browser.newContext({ viewport: { width: 1200, height: 780 } });
const page = await ctx.newPage();
await page.addInitScript(() => {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const g = c.getContext('2d');
  const im = new Image(); im.src = window.__img; 
  navigator.mediaDevices.getDisplayMedia = async () => { setInterval(() => { g.fillStyle = '#2d6a9f'; g.fillRect(0, 0, 1280, 720); g.fillStyle = '#fff'; g.fillRect(800, 400, 300, 200); }, 100); return c.captureStream(10); };
});
await page.route('**/api/mode', (r) => r.fulfill({ json: { mode: 'gemini', reason: null, steps: { verified: 10, draft: 0 } } }));
await page.route('**/api/coach', (r) => r.fulfill({ json: { kind: 'adaptive', mode: 'gemini', aiGenerated: true, verified: false, status: 'next_action', goalUnderstanding: 'Connect to Wi-Fi', screenSummary: 's', nextAction: 'Click the Wi-Fi button.', whereToLook: 'Bottom right corner', why: 'It lists networks.', hint: 'h', clarifyingQuestion: null, progress: 'in_progress', platform: 'windows', target: { box: [560, 620, 700, 780], label: 'Click here' } } }));
await page.goto(process.env.APP_URL ?? 'http://localhost:3000');
await page.getByRole('textbox').first().fill('connect to wifi');
await page.getByRole('button', { name: 'Share my screen' }).click();
await page.getByRole('button', { name: 'Share one window' }).click();
await approve(page);
await page.getByRole('button', { name: 'Use this screenshot' }).click();
await page.getByRole('button', { name: 'Get help' }).click();
await page.locator('#next-h').waitFor();
console.log('PiP API present:', await page.evaluate(() => 'documentPictureInPicture' in window));
await page.getByRole('button', { name: 'Open floating companion' }).click();
await page.waitForTimeout(1500);
const pipWin = await page.evaluate(() => window.documentPictureInPicture?.window ? { w: window.documentPictureInPicture.window.innerWidth, h: window.documentPictureInPicture.window.innerHeight, text: window.documentPictureInPicture.window.document.body.innerText.replace(/\s+/g, ' ').slice(0, 300) } : null);
console.log('PiP window:', JSON.stringify(pipWin));
for (const p of ctx.pages()) console.log('page', p.url());
const pp = ctx.pages().find((p) => p !== page);
if (pp) await pp.screenshot({ path: 'docs/screenshots/gate-c-14-companion.png' });
await page.screenshot({ path: 'docs/screenshots/gate-c-15-main-with-companion.png' });
await browser.close();
