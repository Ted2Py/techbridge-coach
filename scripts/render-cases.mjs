// Renders evaluation/images/*.svg to PNG with the locally installed Chrome (no browser download).
import { readdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5 });
for (const f of readdirSync('evaluation/images').filter((n) => n.endsWith('.svg'))) {
  await page.goto('file://' + process.cwd().replace(/\\/g, '/') + '/evaluation/images/' + f);
  await page.screenshot({ path: `evaluation/images/${f.replace('.svg', '.png')}` });
}
await browser.close();
console.log('rendered');
