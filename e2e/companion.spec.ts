import { expect, test, type Page } from '@playwright/test';
import { addMask, createPreview, makeImage } from './helpers';

/** Synthetic everything: a canvas "screen", a fake Document Picture-in-Picture (a popup), fake speech, and mocked /api endpoints. */
async function stubs(page: Page, o: { delayMs?: number; label?: string; w?: number; h?: number } = {}) {
  await page.addInitScript((o) => {
    const w = window as unknown as Record<string, unknown>;
    w.__calls = 0; w.__stopped = 0; w.__spoken = [] as string[]; w.__cancels = 0; w.__release = null;
    navigator.mediaDevices.getDisplayMedia = async () => {
      (w.__calls as number)++;
      const c = document.createElement('canvas'); c.width = o.w ?? 640; c.height = o.h ?? 360;
      const g = c.getContext('2d')!; g.fillStyle = '#1e66b0'; g.fillRect(0, 0, c.width, c.height);
      const tick = () => { g.fillStyle = '#fff'; g.fillRect(40, 40, 200, 80); };
      tick(); setInterval(tick, 100);
      const s = c.captureStream(10); const t = s.getVideoTracks()[0]!;
      Object.defineProperty(t, 'label', { value: o.label ?? 'Notepad' });
      const orig = t.stop.bind(t); t.stop = () => { (w.__stopped as number)++; orig(); };
      if (o.delayMs) await new Promise((r) => setTimeout(r, o.delayMs));
      return s;
    };
    (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class { text: string; onend: (() => void) | null = null; onerror: (() => void) | null = null; constructor(t: string) { this.text = t; } };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: (u: { text: string }) => { (w.__spoken as string[]).push(u.text); }, cancel: () => { (w.__cancels as number)++; } } });
    (window as unknown as { documentPictureInPicture: unknown }).documentPictureInPicture = { requestWindow: async (opt: { width: number; height: number }) => window.open('', '_blank', `popup,width=${opt.width},height=${opt.height}`) };
  }, o);
}
const get = <T,>(page: Page, k: string) => page.evaluate((key) => (window as unknown as Record<string, unknown>)[key] as T, k);

type Reply = (n: number) => Record<string, unknown>;
async function fakeLive(page: Page, reply?: Reply) {
  let n = 0;
  await page.route('**/api/mode', (r) => r.fulfill({ json: { mode: 'gemini', reason: null, steps: { verified: 10, draft: 0 } } }));
  await page.route('**/api/coach', (r) => { n++; return r.fulfill({ json: { kind: 'adaptive', mode: 'gemini', aiGenerated: true, verified: false, status: 'next_action', goalUnderstanding: 'Connect to Wi-Fi', screenSummary: 's', nextAction: `Step number ${n}.`, whereToLook: 'Bottom right', why: 'Because.', hint: 'h', clarifyingQuestion: null, progress: 'in_progress', platform: 'windows', ...(reply?.(n) ?? {}) } }); });
}
const consent = async (p: Page) => {
  await p.getByRole('button', { name: /Create sanitized preview/ }).click();
  await p.getByLabel(/I have permission/).check();
  await p.getByLabel(/shows no passwords/).check();
};
async function startShared(page: Page) {
  await page.goto('/');
  await page.getByPlaceholder(/What would you like to do/).fill('connect to wifi');
  await page.getByRole('button', { name: 'Share my screen' }).click();
  await consent(page);
  await page.getByRole('button', { name: 'Use this screenshot' }).click();
  await page.getByRole('button', { name: 'Get help' }).click();
  await expect(page.locator('#next-h + p')).toHaveText('Step number 1.');
}
const stepText = (p: Page) => p.locator('#c-next + p');

test('companion: shared session state, privacy review INSIDE the companion, no tab switching', async ({ page }) => {
  await stubs(page); await fakeLive(page);
  await startShared(page);
  const popupP = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Open floating companion' }).click();
  const pop = await popupP;
  await expect(stepText(pop)).toHaveText('Step number 1.');           // same session
  await expect(pop.getByText('Sharing your screen.')).toBeVisible();
  await expect(page.getByText('The floating companion is open.')).toBeVisible();
  const calls = await get<number>(page, '__calls');
  await pop.getByRole('button', { name: "I'm done" }).click();         // captures a frame from the existing stream
  await expect(pop.getByRole('heading', { name: 'Privacy Shield' })).toBeVisible();   // review is in the companion
  await expect(page.getByRole('heading', { name: 'Privacy Shield' })).toHaveCount(0); // not in the main tab
  expect(await get<number>(page, '__calls')).toBe(calls);             // no second picker
  // nothing is sent without approval
  let posts = 0; await page.route('**/api/coach', async (r) => { posts++; await r.fallback(); });
  await consent(pop);
  expect(posts).toBe(0);
  await pop.getByRole('button', { name: 'Send this screenshot' }).click();
  await expect(stepText(pop)).toHaveText('Step number 2.');
  // main page shows the same history
  await page.getByRole('button', { name: 'Bring coaching back to this page' }).click();
  await expect(page.locator('#next-h + p')).toHaveText('Step number 2.');
  await expect(page.getByText('Steps so far')).toBeVisible();
});

test('companion: stuck, ask, stop sharing, finish', async ({ page }) => {
  await stubs(page); await fakeLive(page);
  await startShared(page);
  const popupP = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Open floating companion' }).click();
  const pop = await popupP;
  await pop.getByRole('button', { name: "I'm stuck" }).click();
  await expect(stepText(pop)).toHaveText('Step number 2.');
  await pop.getByPlaceholder('Ask a question…').fill('where is it?');
  await pop.getByRole('button', { name: 'Ask' }).click();
  await expect(stepText(pop)).toHaveText('Step number 3.');
  await pop.getByRole('button', { name: 'Stop sharing' }).click();
  expect(await get<number>(page, '__stopped')).toBe(1);
  await expect(pop.getByText('Not sharing your screen')).toBeVisible();
  await pop.getByRole('button', { name: 'Finish learning session' }).click();
  await expect(page.getByRole('heading', { name: /Confirm|practice|Practice/i }).first()).toBeVisible();
  await expect(pop.isClosed()).toBe(true);
});

test('auto read-aloud: each new instruction once, previous speech cancelled first, repeat and stop work', async ({ page }) => {
  await stubs(page); await fakeLive(page);
  await startShared(page);
  await page.getByLabel('Read each new instruction aloud automatically').check();
  await expect.poll(() => get<string[]>(page, '__spoken')).toHaveLength(1);       // current instruction spoken once when enabled
  const cancels0 = await get<number>(page, '__cancels');
  await page.getByRole('button', { name: 'I did it' }).click();
  await consent(page);
  await page.getByRole('button', { name: 'Send this screenshot' }).click();
  await expect.poll(() => get<string[]>(page, '__spoken')).toHaveLength(2);
  expect((await get<string[]>(page, '__spoken'))[1]).toContain('Step number 2.');
  expect(await get<number>(page, '__cancels')).toBeGreaterThan(cancels0);        // cancelled before speaking
  await page.waitForTimeout(500);
  expect(await get<string[]>(page, '__spoken')).toHaveLength(2);                 // not repeated
  await page.getByLabel('Read each new instruction aloud automatically').uncheck();
});

test('race: a permission answer that arrives after the session ended cannot start sharing', async ({ page }) => {
  await stubs(page, { delayMs: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Share my screen' }).click();           // dialog "open" for 800 ms
  await page.getByRole('button', { name: 'TechBridge Coach, start over' }).click();  // session ends meanwhile
  await page.waitForTimeout(1200);
  await expect(page.getByRole('button', { name: 'Stop sharing' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Privacy Shield' })).toHaveCount(0);
  expect(await get<number>(page, '__stopped')).toBe(1);                           // the late stream was shut down
});

test('capturing TechBridge itself is detected once, with clear guidance', async ({ page }) => {
  await stubs(page, { label: 'TechBridge Coach - Google Chrome' }); await fakeLive(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Share my screen' }).click();
  await expect(page.getByText(/You are sharing TechBridge itself/)).toBeVisible();
  await expect(page.getByText('Stop sharing').first()).toBeVisible();
});

test('a repeated, unchanged picture is flagged as possibly stale', async ({ page }) => {
  await stubs(page); await fakeLive(page);
  await startShared(page);
  await page.getByRole('button', { name: 'I did it' }).click();
  await expect(page.getByText(/looks the same as your last one/)).toBeVisible();
});

test.describe('visual spotlight', () => {
  const sizes: [number, number][] = [[800, 600], [1920, 1080], [600, 1000]];
  const BOX = [250, 500, 400, 700]; // ymin, xmin, ymax, xmax on 0..1000
  for (const [w, h] of sizes) {
    test(`the box lands on the same fraction of the image at ${w}x${h}`, async ({ page }) => {
      await stubs(page);
      await fakeLive(page, () => ({ target: { box: BOX, label: 'Click here' } }));
      await page.goto('/');
      await page.getByRole('button', { name: /Add a screenshot/ }).click();
      const png = await makeImage(page, w, h, 'png', 'g.fillStyle="#357";g.fillRect(0,0,w,h);g.fillStyle="#fc0";g.fillRect(w*0.5,h*0.25,w*0.2,h*0.15);');
      await page.setInputFiles('#file', { name: 'x.png', mimeType: 'image/png', buffer: png });
      await createPreview(page);
      await page.getByLabel(/I have permission/).check();
      await page.getByLabel(/shows no passwords/).check();
      await page.getByRole('button', { name: 'Use this screenshot' }).click();
      await page.getByPlaceholder(/What would you like to do/).fill('click it');
      await page.getByRole('button', { name: 'Get help' }).click();
      const box = page.getByTestId('spotlight-box');
      await expect(box).toBeVisible();
      const [ib, bb] = [await page.getByTestId('spotlight-img').boundingBox(), await box.boundingBox()];
      const f = (v: number, d: number) => v / d;
      expect(f(bb!.x - ib!.x, ib!.width)).toBeCloseTo(0.5, 1);
      expect(f(bb!.y - ib!.y, ib!.height)).toBeCloseTo(0.25, 1);
      expect(f(bb!.width, ib!.width)).toBeCloseTo(0.2, 1);
      expect(f(bb!.height, ib!.height)).toBeCloseTo(0.15, 1);
      // toggle
      await page.getByRole('button', { name: 'Hide highlight' }).click();
      await expect(box).toHaveCount(0);
      await page.getByRole('button', { name: 'Show highlight' }).click();
      await expect(box).toBeVisible();
      // stale after the user says the step is done
      await page.getByRole('button', { name: 'I did it' }).click();
      await page.getByRole('button', { name: 'Cancel' }).click();
      await expect(box).toHaveCount(0);
    });
  }

  test('no highlight when the target overlaps a covered area', async ({ page }) => {
    await stubs(page);
    await fakeLive(page, () => ({ target: { box: BOX, label: 'Click here' } }));
    await page.goto('/');
    await page.getByRole('button', { name: /Add a screenshot/ }).click();
    const png = await makeImage(page, 800, 600, 'png', 'g.fillStyle="#357";g.fillRect(0,0,w,h);');
    await page.setInputFiles('#file', { name: 'x.png', mimeType: 'image/png', buffer: png });
    await addMask(page, 55, 30, 10, 10);           // covers part of the target (x 50-70%, y 25-40%)
    await createPreview(page);
    await page.getByLabel(/I have permission/).check();
    await page.getByLabel(/shows no passwords/).check();
    await page.getByRole('button', { name: 'Use this screenshot' }).click();
    await page.getByPlaceholder(/What would you like to do/).fill('click it');
    await page.getByRole('button', { name: 'Get help' }).click();
    await expect(page.locator('#next-h + p')).toBeVisible();
    await expect(page.getByTestId('spotlight-box')).toHaveCount(0);
  });
});

test('push-to-talk: discloses the microphone, runs commands, confirms questions before sending', async ({ page }) => {
  await stubs(page); await fakeLive(page);
  await page.addInitScript(() => {
    (window as unknown as Record<string, unknown>).SpeechRecognition = class {
      onresult: ((e: unknown) => void) | null = null; onend: (() => void) | null = null; onerror: (() => void) | null = null;
      start() { const say = (window as unknown as { __say?: string }).__say ?? 'repeat'; setTimeout(() => { this.onresult?.({ results: [[{ transcript: say }]] }); this.onend?.(); }, 20); }
      stop() { /* noop */ }
    };
  });
  await startShared(page);
  await page.getByRole('button', { name: /Talk/ }).first().click();
  await expect(page.getByText(/uses your microphone only while you talk/)).toBeVisible();
  await expect(page.getByText(/online speech service/)).toBeVisible();
  await page.getByRole('button', { name: 'Start listening' }).click();   // "repeat" -> speaks again, no extra request
  await expect.poll(() => get<string[]>(page, '__spoken').then((a) => a.length)).toBe(1);
  await page.evaluate(() => { (window as unknown as { __say: string }).__say = 'Where is the button?'; });
  await page.getByRole('button', { name: /Talk/ }).first().click();
  await page.getByRole('button', { name: 'Start listening' }).click();
  await expect(page.getByText('Where is the button?')).toBeVisible();   // confirmed first, not auto-sent
  await expect(page.locator('#next-h + p')).toHaveText('Step number 1.');
  await page.getByRole('button', { name: 'Send question' }).click();
  await expect(page.locator('#next-h + p')).toHaveText('Step number 2.');
});
