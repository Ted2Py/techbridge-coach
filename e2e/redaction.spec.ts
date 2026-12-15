import { expect, test } from '@playwright/test';
import { createHash } from 'node:crypto';
import { addMask, approve, createPreview, makeImage, near, previewPixel, sha256, startSession, withExifOrientation } from './helpers';

const RED = [255, 0, 0], BLUE = [0, 0, 255], BLACK = [0, 0, 0];
// left half red, right half blue
const halves = 'g.fillStyle="#f00";g.fillRect(0,0,w/2,h);g.fillStyle="#00f";g.fillRect(w/2,0,w/2,h);';

test.describe('real upload and redaction', () => {
  test('large PNG is downscaled; masks scale with it; overlapping masks union; exported pixels are black', async ({ page }) => {
    await startSession(page);
    const png = await makeImage(page, 3200, 1600, 'png', halves);
    await page.setInputFiles('#file', { name: 'big.png', mimeType: 'image/png', buffer: png });
    await page.getByRole('button', { name: 'Cover private areas' }).click();
    await expect(page.getByLabel(/Screenshot editor/)).toBeVisible();
    await addMask(page, 50, 0, 50, 50);       // top-right quadrant
    await addMask(page, 40, 25, 30, 50);      // overlaps the first, and extends left over red
    await createPreview(page);
    await expect(page.getByAltText(/exact sanitized image/)).toBeVisible();

    const p = await previewPixel(page, 0.5, 0.5);
    expect(Math.max(p.w, p.h)).toBeLessThanOrEqual(1600);   // resized from 3200
    expect(p.w).toBe(1600); expect(p.h).toBe(800);           // aspect ratio kept

    // inside mask 1 only (right half blue area, top)
    expect(near((await previewPixel(page, 0.75, 0.1)).rgb, BLACK)).toBe(true);
    // inside mask 2 only (over the red half: x 40-70%, y 25-75%)
    expect(near((await previewPixel(page, 0.45, 0.6)).rgb, BLACK)).toBe(true);
    // inside the overlap
    expect(near((await previewPixel(page, 0.55, 0.35)).rgb, BLACK)).toBe(true);
    // outside both: red on the left, blue bottom-right
    expect(near((await previewPixel(page, 0.1, 0.5)).rgb, RED)).toBe(true);
    expect(near((await previewPixel(page, 0.9, 0.9)).rgb, BLUE)).toBe(true);
    // just outside mask 2's left edge (x=40%) stays red
    expect(near((await previewPixel(page, 0.38, 0.5)).rgb, RED)).toBe(true);
  });

  test('output is a fresh JPEG with no EXIF/metadata and is under 2 MB', async ({ page }) => {
    await startSession(page);
    const jpeg = withExifOrientation(await makeImage(page, 400, 200, 'jpeg', halves), 1);
    expect(jpeg.includes(Buffer.from('Exif'))).toBe(true); // sanity: the input DOES carry EXIF
    await page.setInputFiles('#file', { name: 'x.jpg', mimeType: 'image/jpeg', buffer: jpeg });
    await createPreview(page);
    const info = await page.evaluate(async () => {
      const img = document.querySelector<HTMLImageElement>('img[alt^="The exact"]')!;
      const buf = new Uint8Array(await (await fetch(img.src)).arrayBuffer());
      let s = ''; for (const b of buf) s += String.fromCharCode(b);
      return { size: buf.length, head: [buf[0], buf[1]], exif: s.includes('Exif') || s.includes('http://ns.adobe.com/xap') };
    });
    expect(info.head).toEqual([0xff, 0xd8]);
    expect(info.exif).toBe(false);
    expect(info.size).toBeLessThan(2 * 1024 * 1024);
  });

  test('EXIF orientation is applied before masking (what you see is what is masked and sent)', async ({ page }) => {
    await startSession(page);
    // Stored 400x200: left red, right blue. Orientation 6 = rotate 90 degrees clockwise => displayed 200x400, red on TOP, blue on BOTTOM.
    const jpeg = withExifOrientation(await makeImage(page, 400, 200, 'jpeg', halves), 6);
    await page.setInputFiles('#file', { name: 'rot.jpg', mimeType: 'image/jpeg', buffer: jpeg });
    await createPreview(page);
    const top = await previewPixel(page, 0.5, 0.2);
    const bottom = await previewPixel(page, 0.5, 0.8);
    expect([top.w, top.h]).toEqual([200, 400]);
    expect(near(top.rgb, RED, 60)).toBe(true);
    expect(near(bottom.rgb, BLUE, 60)).toBe(true);
  });

  test('one consent per session; the picture is prepared automatically; edits regenerate it; a new picture never inherits covered areas', async ({ page }) => {
    await page.route('**/api/mode', (r) => r.fulfill({ json: { mode: 'gemini', reason: null, steps: { verified: 10, draft: 0 } } }));
    await page.route('**/api/coach', (r) => r.fulfill({ json: { kind: 'clarify', mode: 'gemini', reasonCode: 'test', message: 'intercepted' } }));
    await startSession(page);
    const png = await makeImage(page, 600, 800, 'png', halves);
    await page.setInputFiles('#file', { name: 'a.png', mimeType: 'image/png', buffer: png });
    await createPreview(page);                                             // no "create preview" step
    const send = page.getByRole('button', { name: 'Use this screenshot' });
    await expect(send).toBeDisabled();                                     // consent not given yet
    await page.getByLabel(/I understand this picture will be sent/).check();
    await expect(send).toBeEnabled();
    // optional cover controls: a new box regenerates the picture and Send stays available (no second consent)
    await page.getByRole('button', { name: 'Cover private areas' }).click();
    const before = (await previewPixel(page, 0.1, 0.1)).rgb;
    await addMask(page, 0, 0, 50, 50);
    await expect.poll(async () => near((await previewPixel(page, 0.1, 0.1)).rgb, [0, 0, 0])).toBe(true);
    expect(near(before, [0, 0, 0])).toBe(false);
    await expect(send).toBeEnabled();
    await send.click();                                                    // attach; consent is now recorded for the session
    await page.getByPlaceholder(/What would you like to do/).fill('help me');
    await page.getByRole('button', { name: 'Get help' }).click();
    await expect(page.getByText('intercepted')).toBeVisible();
    // next picture in the same session: no checkbox, no repeated terms, and the old mask is NOT reused
    await page.getByRole('button', { name: 'Replace screenshot' }).click();
    await page.setInputFiles('#file', { name: 'b.png', mimeType: 'image/png', buffer: png });
    await createPreview(page);
    await expect(page.getByLabel(/I understand this picture will be sent/)).toHaveCount(0);
    expect(near((await previewPixel(page, 0.1, 0.1)).rgb, RED, 60)).toBe(true);   // top-left is uncovered red again
    await expect(page.getByRole('button', { name: 'Send this screenshot' })).toBeEnabled();
  });

  test('live-style request sends EXACTLY the previewed bytes, not the original file, and no sample label', async ({ page }) => {
    // Pretend the server is in Gemini mode, but intercept the request: nothing leaves the machine.
    await page.route('**/api/mode', (r) => r.fulfill({ json: { mode: 'gemini', reason: null, steps: { verified: 0, draft: 12 } } }));
    let posted: Buffer | null = null;
    await page.route('**/api/coach', async (r) => { posted = r.request().postDataBuffer(); await r.fulfill({ json: { kind: 'clarify', mode: 'gemini', reasonCode: 'test', message: 'intercepted' } }); });
    await startSession(page);
    const original = await makeImage(page, 800, 600, 'png', halves);
    await page.setInputFiles('#file', { name: 'orig.png', mimeType: 'image/png', buffer: original });
    await addMask(page, 10, 10, 30, 30);
    await createPreview(page);
    const previewBytes = Buffer.from(await page.evaluate(async () => {
      const img = document.querySelector<HTMLImageElement>('img[alt^="The exact"]')!;
      const buf = new Uint8Array(await (await fetch(img.src)).arrayBuffer());
      let s = ''; for (const b of buf) s += String.fromCharCode(b);
      return btoa(s);
    }), 'base64');
    await approve(page);
    await page.getByRole('button', { name: 'Use this screenshot' }).click();
    await page.getByPlaceholder(/What would you like to do/).fill('help me with this');
    await page.getByRole('button', { name: 'Get help' }).click();
    await expect(page.getByText('intercepted')).toBeVisible();

    expect(posted).not.toBeNull();
    const body = posted as unknown as Buffer;
    expect(body.includes(previewBytes)).toBe(true);                  // the exact previewed bytes are in the request
    expect(body.includes(original.subarray(0, 64))).toBe(false);     // the original file's bytes are not
    expect(body.includes(Buffer.from('name="sampleId"'))).toBe(false);
    expect(sha256(previewBytes)).not.toBe(createHash('sha256').update(original).digest('hex'));
  });
});
