// REAL Chrome speech synthesis (not a stub). The coaching API is mocked and the screenshot is a synthetic demo image; only the voice is real.
// Audio plays through the speakers for a few seconds. Events from the real engine are recorded.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
const url = process.env.APP_URL ?? 'http://localhost:3000';
const browser = await chromium.launch({ channel: 'chrome', headless: true, ignoreDefaultArgs: ['--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
await page.addInitScript(() => {
  window.__ev = [];
  const synth = window.speechSynthesis; const orig = synth.speak.bind(synth);
  synth.speak = (u) => { for (const t of ['start', 'end', 'error']) u.addEventListener(t, (e) => window.__ev.push(`${t}:${(u.text || '').slice(0, 28)}${e.error ? ':' + e.error : ''}`)); window.__ev.push(`speak:${u.text.slice(0, 28)}|voice=${u.voice ? u.voice.name : 'default'}`); return orig(u); };
});
let n = 0;
await page.route('**/api/mode', (r) => r.fulfill({ json: { mode: 'gemini', reason: null, steps: { verified: 10, draft: 0 } } }));
await page.route('**/api/coach', (r) => { n++; return r.fulfill({ json: { kind: 'adaptive', mode: 'gemini', aiGenerated: true, verified: false, status: 'next_action', goalUnderstanding: 'Test', screenSummary: 's', nextAction: `Click step number ${n}.`, whereToLook: 'Bottom right', why: 'w', hint: 'h', clarifyingQuestion: null, progress: 'in_progress', platform: 'windows' } }); });
await page.goto(url);
console.log('voices:', await page.evaluate(async () => { await new Promise((r) => setTimeout(r, 800)); return speechSynthesis.getVoices().map((v) => v.name + '/' + v.lang).slice(0, 4).join(' ; ') || 'NONE'; }));
const png = readFileSync('public/demo/wifi-flyout.png');
async function attach() {
  await page.locator('[role=dialog] input[type=file]').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: png });
  await page.getByAltText(/exact sanitized image/).waitFor({ timeout: 20000 });
  const cb = page.getByLabel(/I understand this picture will be sent/); if (await cb.count()) await cb.check();
}
await page.getByPlaceholder(/What would you like to do/).fill('test');
await page.getByRole('button', { name: /Add a screenshot/ }).click();
await attach();
await page.getByRole('button', { name: 'Use this screenshot' }).click();
await page.getByRole('button', { name: 'Get help' }).click();
await page.locator('#next-h').waitFor();
await page.getByLabel('Read each new instruction aloud automatically').check();   // explicit click
await page.waitForTimeout(4500);
console.log('after enabling:', JSON.stringify(await page.evaluate(() => window.__ev)));
await page.evaluate(() => { window.__ev.length = 0; });
await page.getByRole('button', { name: 'I did it' }).click();
await attach();
await page.getByRole('button', { name: 'Send this screenshot' }).click();
await page.locator('#next-h + p', { hasText: 'number 2' }).waitFor();
await page.waitForTimeout(4500);
console.log('checkbox:', await page.getByLabel('Read each new instruction aloud automatically').isChecked(), 'text:', await page.locator('#next-h + p').innerText().catch(()=>'?')); console.log('new instruction:', JSON.stringify(await page.evaluate(() => window.__ev)));
await page.evaluate(() => { window.__ev.length = 0; });
await page.getByRole('button', { name: /Read aloud|Repeat/ }).first().click();
await page.waitForTimeout(500);
await page.getByRole('button', { name: /Stop reading/ }).click().catch(() => {});
await page.waitForTimeout(800);
console.log('repeat/stop:', JSON.stringify(await page.evaluate(() => window.__ev)), '| speaking now:', await page.evaluate(() => speechSynthesis.speaking));
await browser.close();
