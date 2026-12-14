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

export async function startSession(page: Page, goalLabel = 'Make text bigger', platform: 'iPhone' | 'Windows 11' = 'iPhone') {
  await page.goto('/');
  await page.getByLabel(platform, { exact: true }).check();
  await page.getByLabel(goalLabel).check();
  await page.getByRole('button', { name: 'Continue to screenshot' }).click();
  await expect(page.getByRole('heading', { name: 'Privacy Shield' })).toBeVisible();
}

export async function chooseSampleAndAnalyze(page: Page, sampleLabel: string) {
  await page.getByRole('button', { name: sampleLabel }).first().click();
  await page.getByRole('button', { name: /Create sanitized preview/ }).click();
  await page.getByLabel(/I have permission/).check();
  await page.getByLabel(/shows no passwords/).check();
  await page.getByRole('button', { name: 'Analyze this screen' }).click();
}

/** RGB of one pixel in the previewed (sanitized) image, with normalized coords. */
export async function previewPixel(page: Page, fx: number, fy: number): Promise<{ rgb: number[]; w: number; h: number }> {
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
  await page.getByLabel('left (%)', { exact: false }).fill(String(left));
  await page.getByLabel('top (%)').fill(String(top));
  await page.getByLabel('width (%)').fill(String(width));
  await page.getByLabel('height (%)').fill(String(height));
  await page.getByRole('button', { name: 'Add box' }).click();
}

export const near = (rgb: number[], target: number[], tol = 40) => rgb.every((v, i) => Math.abs(v - target[i]!) <= tol);

/** Click "Create sanitized preview" and wait until the preview image is really there. */
export async function createPreview(page: Page) {
  await page.getByRole('button', { name: /Create sanitized preview/ }).click();
  const t0 = Date.now();
  await expect(page.getByAltText(/exact sanitized image/)).toBeVisible({ timeout: 20_000 });
  const ms = Date.now() - t0;
  if (ms > 2000) console.log(`note: preview took ${ms} ms`);
}

/** From a guide result: open practice and finish every step without using any hint, landing on the Confirm screen. */
export async function goToConfirm(page: Page) {
  await page.getByRole('button', { name: 'Ready for practice' }).click();
  for (let i = 0; i < 6; i++) {
    const done = page.getByRole('button', { name: /Learner finished this step|Finished: learner completed/ });
    if (!(await done.isVisible())) break;
    await done.click();
  }
  await expect(page.getByText('Confirm: how much help did the learner need?')).toBeVisible();
}
