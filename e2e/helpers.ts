import { expect, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';

export const sha256 = (b: Buffer | Uint8Array) => createHash('sha256').update(b).digest('hex');

/** Makes a real PNG or JPEG in the browser (so the file is genuine), returns raw bytes. */
export async function makeImage(page: Page, w: number, h: number, kind: 'png' | 'jpeg', paint: string): Promise<Buffer> {
  const b64 = await page.evaluate(async ({ w, h, kind, paint }) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d')!;
    new Function('g', 'w', 'h', paint)(g, w, h);
    const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), kind === 'png' ? 'image/png' : 'image/jpeg', 0.95));
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = ''; for (const b of buf) s += String.fromCharCode(b);
    return btoa(s);
  }, { w, h, kind, paint });
  return Buffer.from(b64, 'base64');
}

/** Insert an EXIF APP1 segment with Orientation=value right after the JPEG SOI marker. */
export function withExifOrientation(jpeg: Buffer, value: number): Buffer {
  const tiff = Buffer.from([0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, value, 0, 0, 0, 0, 0, 0]);
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]);
  const seg = Buffer.concat([Buffer.from([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 255]), body]);
  return Buffer.concat([jpeg.subarray(0, 2), seg, jpeg.subarray(2)]);
}

export async function startSession(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Add a screenshot/ }).click();
  await expect(page.getByRole('heading', { name: 'Privacy Shield' })).toBeVisible();
}

/** Home → ask → attach a labeled sample screen (sample mode) → send. */
export async function askWithSample(page: Page, question: string, platform: 'Windows' | 'iPhone', sampleLabel: string) {
  await page.goto('/');
  await page.getByRole('group', { name: 'Device' }).getByText(platform, { exact: false }).click();
  await page.getByPlaceholder(/What would you like to do/).fill(question);
  await page.getByRole('button', { name: /Add a screenshot/ }).click();
  await chooseSampleAndAnalyze(page, sampleLabel);
  await page.getByRole('button', { name: 'Get help' }).click();
}

export async function chooseSampleAndAnalyze(page: Page, sampleLabel: string) {
  await page.getByRole('button', { name: sampleLabel }).first().click();
  await approve(page);
  await page.getByRole('button', { name: /Use this screenshot|Send this screenshot/ }).click();
}

/** RGB of one pixel in the previewed (sanitized) image, with normalized coords. */
export async function previewPixel(page: Page, fx: number, fy: number): Promise<{ rgb: number[]; w: number; h: number }> {
  await page.locator('img[alt^="The exact"]').waitFor({ timeout: 20_000 });
  return page.evaluate(async ({ fx, fy }) => {
    const img = document.querySelector<HTMLImageElement>('img[alt^="The exact"]')!;
    await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d')!; g.drawImage(img, 0, 0);
    const d = g.getImageData(Math.min(c.width - 1, Math.floor(fx * c.width)), Math.min(c.height - 1, Math.floor(fy * c.height)), 1, 1).data;
    return { rgb: [d[0]!, d[1]!, d[2]!], w: c.width, h: c.height };
  }, { fx, fy });
}

export async function addMask(page: Page, left: number, top: number, width: number, height: number) {
  const cover = page.getByRole('button', { name: 'Cover private areas' });
  if ((await cover.getAttribute('aria-expanded')) === 'false') await cover.click();
  await page.getByLabel('left (%)', { exact: false }).fill(String(left));
  await page.getByLabel('top (%)').fill(String(top));
  await page.getByLabel('width (%)').fill(String(width));
  await page.getByLabel('height (%)').fill(String(height));
  await page.getByRole('button', { name: 'Add box' }).click();
}

export const near = (rgb: number[], target: number[], tol = 40) => rgb.every((v, i) => Math.abs(v - target[i]!) <= tol);

/** The sanitized picture is prepared automatically; wait until it is really there. */
export async function createPreview(page: Page) {
  const t0 = Date.now();
  await expect(page.getByAltText(/exact sanitized image/)).toBeVisible({ timeout: 20_000 });
  const ms = Date.now() - t0;
  if (ms > 2000) console.log(`note: preview took ${ms} ms`);
}

/** Wait for the automatic preview, then give the ONE-TIME consent if it is being asked for. */
export async function approve(p: Page) {
  await createPreview(p);
  const cb = p.getByLabel(/I understand this picture will be sent/);
  if (await cb.count()) await cb.check();
}

/** "Share my screen" → choose "one window" in TechBridge's explainer (the browser's own picker is stubbed in tests). */
export async function shareWindow(p: Page) {
  await p.getByRole('button', { name: 'Share my screen' }).first().click();
  await p.getByRole('button', { name: 'Share one window' }).click();
}

/** Finish the session: finish → practice (no hints) → confirm. */
export async function finishToConfirm(page: Page) {
  await page.getByRole('button', { name: 'Finish session' }).click();
  const practice = page.getByRole('button', { name: /^Practice (now|anyway)$/ });
  if (await practice.isVisible().catch(() => false) || await practice.waitFor({ timeout: 5000 }).then(() => true).catch(() => false)) { await expect(practice).toBeEnabled({ timeout: 20_000 }); await practice.click(); }
  for (let i = 0; i < 6; i++) {
    const done = page.getByRole('button', { name: /I finished (this|the last) step/ });
    if (!(await done.isVisible())) break;
    await done.click();
  }
}
