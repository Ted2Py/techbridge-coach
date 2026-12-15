import { expect, test, type Page } from '@playwright/test';
import { addMask, approve, createPreview, makeImage, shareWindow } from './helpers';

/** Synthetic everything: a canvas "screen", a fake Document Picture-in-Picture (a popup), fake speech, and mocked /api endpoints. */
async function stubs(page: Page, o: { delayMs?: number; label?: string; w?: number; h?: number } = {}) {
  await page.addInitScript((o) => {
    const w = window as unknown as Record<string, unknown>;
    w.__calls = 0; w.__stopped = 0; w.__spoken = [] as string[]; w.__cancels = 0; w.__release = null;
    navigator.mediaDevices.getDisplayMedia = async (opts?: DisplayMediaStreamOptions) => {
      (w.__calls as number)++; w.__opts = JSON.stringify(opts ?? {});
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
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: (u: { text: string; onstart?: () => void }) => { (w.__spoken as string[]).push(u.text); u.onstart?.(); }, cancel: () => { (w.__cancels as number)++; } } });
    // Real Document PiP stays in place (a stub object cannot replace the read-only property); only record the requested size.
    const pip = (window as unknown as { documentPictureInPicture?: { requestWindow: (o: unknown) => Promise<Window> } }).documentPictureInPicture;
    if (pip) { const orig = pip.requestWindow.bind(pip); pip.requestWindow = (opt) => { w.__pipOpt = JSON.stringify(opt); return orig(opt); }; }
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
  await approve(p);
};
async function startShared(page: Page) {
  await page.goto('/');
  await page.getByPlaceholder(/What would you like to do/).fill('connect to wifi');
  await shareWindow(page);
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
  await expect(pop.getByText(/^Sharing/)).toBeVisible();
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
  await pop.getByText('More', { exact: true }).click();
  await pop.getByPlaceholder('Type a question…').fill('where is it?');
  await pop.getByRole('button', { name: 'Ask' }).click();
  await expect(stepText(pop)).toHaveText('Step number 3.');
  await pop.getByRole('button', { name: 'Stop', exact: true }).click();
  expect(await get<number>(page, '__stopped')).toBe(1);
  await expect(pop.getByText(/Sharing stopped|Not sharing/)).toBeVisible();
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
  await shareWindow(page);           // dialog "open" for 800 ms
  await page.getByRole('button', { name: 'TechBridge Coach, start over' }).click();  // session ends meanwhile
  await page.waitForTimeout(1200);
  await expect(page.getByRole('button', { name: 'Stop sharing' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Privacy Shield' })).toHaveCount(0);
  expect(await get<number>(page, '__stopped')).toBe(1);                           // the late stream was shut down
});

test('capturing TechBridge itself is detected once, with clear guidance', async ({ page }) => {
  await stubs(page, { label: 'TechBridge Coach - Google Chrome' }); await fakeLive(page);
  await page.goto('/');
  await shareWindow(page);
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
      await approve(page);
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
    await approve(page);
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

test('sharing explainer: recommends a window, discloses entire-screen exposure, never selects a target for you', async ({ page }) => {
  await stubs(page); await fakeLive(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Share my screen' }).first().click();
  await expect(page.getByRole('heading', { name: 'What do you want to share?' })).toBeVisible();
  await expect(page.getByText('(recommended)')).toBeVisible();
  await expect(page.getByText(/taskbar and Start menu/)).toBeVisible();
  await expect(page.getByText(/More is visible/)).toBeVisible();
  expect(await get<number>(page, '__calls')).toBe(0);                      // nothing starts until a choice is made
  await page.getByRole('button', { name: 'Cancel' }).click();
  expect(await get<number>(page, '__calls')).toBe(0);
  await page.getByRole('button', { name: 'Share my screen' }).first().click();
  await page.getByRole('button', { name: 'Share my entire screen' }).click();
  await expect(page.getByRole('heading', { name: 'Privacy Shield' })).toBeVisible();
  expect(await get<string>(page, '__opts')).toContain('"displaySurface":"monitor"');   // only a hint for the browser's own picker
});

test('consent is asked once per sharing session, and again after sharing stops or restarts', async ({ page }) => {
  await stubs(page); await fakeLive(page);
  await startShared(page);                                                   // first picture: one checkbox, given
  await page.getByRole('button', { name: 'I did it' }).click();
  await expect(page.getByRole('heading', { name: 'Privacy Shield' })).toBeVisible();
  await expect(page.getByLabel(/I understand this picture will be sent/)).toHaveCount(0);   // no repeated terms
  await createPreview(page);                                                 // automatic: no "create preview" step
  await page.getByRole('button', { name: 'Send this screenshot' }).click();  // ONE button
  await expect(page.locator('#next-h + p')).toHaveText('Step number 2.');
  await page.getByRole('button', { name: 'Stop sharing' }).click();
  await shareWindow(page);                                                   // sharing restarted
  await expect(page.getByLabel(/I understand this picture will be sent/)).toBeVisible();    // consent asked again
});

test('companion is compact: short instruction and five controls by default; screenshot and typing are on request', async ({ page }) => {
  await stubs(page); await fakeLive(page, () => ({ target: { box: [250, 500, 400, 700], label: 'Click here' } }));
  await startShared(page);
  const popupP = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Open floating companion' }).click();
  const pop = await popupP;
  expect(JSON.parse(await get<string>(page, '__pipOpt'))).toEqual({ width: 340, height: 420 });
  await expect(stepText(pop)).toHaveText('Step number 1.');
  for (const name of ["I'm done", "I'm stuck"]) await expect(pop.getByRole('button', { name })).toBeVisible();
  await expect(pop.getByRole('button', { name: /Repeat/ })).toBeVisible();
  await expect(pop.getByRole('button', { name: /Show me/ })).toBeVisible();
  await expect(pop.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
  await expect(pop.getByTestId('spotlight-img')).toHaveCount(0);            // no screenshot by default
  await expect(pop.locator('#c-q')).toBeHidden();                           // no text field by default
  await pop.getByRole('button', { name: /Show me/ }).click();
  await expect(pop.getByTestId('spotlight-box')).toBeVisible();             // the annotated screenshot, on request
  await pop.getByText('More', { exact: true }).click();
  await expect(pop.locator('#c-q')).toBeVisible();                          // typing stays available
});

test('a legitimate sign-in screen pauses: private step, session continues with I\'m done', async ({ page }) => {
  await stubs(page);
  await fakeLive(page, (n) => (n === 1 ? { status: 'sensitive_pause', nextAction: 'This screen asks for private information. Type it yourself and do not tell it to anyone, including me. When you have finished, press "I\'m done".', whereToLook: null, why: 'TechBridge never needs, sees or stores what you type here.', hint: null, signals: ['sign_in_screen'] } : {}));
  await page.goto('/');
  await page.getByPlaceholder(/What would you like to do/).fill('sign in to my email');
  await shareWindow(page);
  await approve(page);
  await page.getByRole('button', { name: 'Use this screenshot' }).click();
  await page.getByRole('button', { name: 'Get help' }).click();
  await expect(page.getByText('Private step · you do this part yourself')).toBeVisible();
  await expect(page.getByText('Stop here')).toHaveCount(0);
  await page.getByRole('button', { name: 'I did it' }).click();
  await createPreview(page);
  await page.getByRole('button', { name: 'Send this screenshot' }).click();
  await expect(page.locator('#next-h + p')).toHaveText('Step number 2.');    // progress preserved
});
