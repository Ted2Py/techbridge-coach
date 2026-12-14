// Drives the RUNNING app (live Gemini if configured) through the demo and saves desktop screenshots to docs/screenshots/.
// Usage: node scripts/capture-demo.mjs [http://localhost:3000]. Uses synthetic, non-personal images from public/demo.
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://localhost:3000';
mkdirSync('docs/screenshots', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const shot = (n) => page.screenshot({ path: `docs/screenshots/gate-c-${n}.png` });
const log = [];

async function attach(file, label = 'Use this screenshot') {
  const buf = Buffer.from(await (await fetch(`${url}/demo/${file}`)).arrayBuffer());
  await page.locator('[role=dialog] input[type=file]').setInputFiles({ name: file, mimeType: 'image/png', buffer: buf });
  await page.getByRole('button', { name: /Create sanitized preview/ }).click();
  await page.getByAltText(/exact sanitized image/).waitFor({ timeout: 20000 });
  await page.getByLabel(/I have permission/).check();
  await page.getByLabel(/shows no passwords/).check();
  await page.getByRole('button', { name: label }).click();
}
async function ask(question, file) {
  await page.goto(url);
  await page.getByRole('textbox', { name: /What do you want to do/ }).fill(question);
  await page.getByRole('button', { name: 'Add a screenshot' }).click();
  await attach(file);
  const t0 = Date.now();
  await page.getByRole('button', { name: 'Get help' }).click();
  await page.locator('h2#next-h, h2#r-h').first().waitFor({ timeout: 60000 });
  log.push({ question, file, ms: Date.now() - t0, text: (await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 300) });
}

await page.goto(url);
await shot('1-home');

// A) verified coaching from a natural-language question
await ask("I can't read the small words on my screen", 'win-accessibility.png');
await shot('2-workspace-verified');

// B) adaptive coaching on an unfamiliar interface, two consecutive steps
await ask('I want to get on the internet at home', 'wifi-flyout.png');
await shot('3-workspace-adaptive');
await page.getByRole('button', { name: 'I did it' }).click();
await attach('wifi-networks.png', 'Send this screenshot');
await page.locator('text=Steps so far').waitFor();
await page.getByRole('button', { name: 'Show me a hint' }).waitFor({ timeout: 60000 });
await shot('4-workspace-second-step');
await page.getByRole('button', { name: 'I did it' }).click();
await page.getByRole('button', { name: 'Cancel' }).click();

// C) finish -> practice -> confirm -> card
await page.getByRole('button', { name: 'Finish session' }).click();
await shot('5-practice');
await page.getByRole('button', { name: 'Show a hint' }).click();
for (let i = 0; i < 4; i++) {
  const done = page.getByRole('button', { name: /Learner finished this step|Finished: learner completed/ });
  if (!(await done.isVisible())) break;
  await done.click();
}
await page.getByLabel('With a hint').check();
await shot('6-confirm');
await page.getByRole('button', { name: 'Make the take-home skill card' }).click();
await page.getByLabel(/First name/).fill('Rose');
await shot('7-skill-card');
log.cardText = await page.locator('#skill-card').innerText();
await page.emulateMedia({ media: 'print' });
await page.pdf({ path: 'docs/screenshots/.print-check.pdf', format: 'Letter' });
await page.screenshot({ path: 'docs/screenshots/gate-c-9-skill-card-print-view.png' });
await page.emulateMedia({ media: 'screen' });

// D) suspicious content
await ask('Is this okay to click?', 'fake-popup.png');
await shot('8-safety-stop');
await browser.close();
console.log(JSON.stringify(log, null, 1));
