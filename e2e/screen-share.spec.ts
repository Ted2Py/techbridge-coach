import { expect, test, type Page } from '@playwright/test';

/** Stub getDisplayMedia with a canvas stream (the real browser picker cannot be driven headlessly) and record track stops and calls. */
async function stubShare(page: Page, behavior: 'ok' | 'denied' | 'unsupported' = 'ok') {
  await page.addInitScript((b) => {
    const w = window as unknown as { __calls: number; __stopped: number; __tracks: MediaStreamTrack[]; __spoken: string[]; __cancels: number };
    w.__calls = 0; w.__stopped = 0; w.__tracks = []; w.__spoken = []; w.__cancels = 0;
    if (b === 'unsupported') { Object.defineProperty(navigator, 'mediaDevices', { value: {}, configurable: true }); return; }
    navigator.mediaDevices.getDisplayMedia = async () => {
      w.__calls++;
      if (b === 'denied') throw new DOMException('denied', 'NotAllowedError');
      const c = document.createElement('canvas'); c.width = 640; c.height = 360;
      const g = c.getContext('2d')!; g.fillStyle = '#1e66b0'; g.fillRect(0, 0, 640, 360); g.fillStyle = '#fff'; g.fillRect(40, 40, 200, 80);
      setInterval(() => g.fillRect(40, 40, 200, 80), 100);
      const s = c.captureStream(10);
      const t = s.getVideoTracks()[0]!;
      const orig = t.stop.bind(t);
      t.stop = () => { w.__stopped++; orig(); };
      w.__tracks.push(t);
      return s;
    };
    // Speech stub
    (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class { text: string; onend: (() => void) | null = null; onerror: (() => void) | null = null; constructor(t: string) { this.text = t; } };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: (u: { text: string }) => { w.__spoken.push(u.text); }, cancel: () => { w.__cancels++; } } });
  }, behavior);
}
const get = <T,>(page: Page, k: string) => page.evaluate((key) => (window as unknown as Record<string, unknown>)[key] as T, k);

/** Pretend the server runs Gemini and answers adaptively; nothing leaves the machine. */
async function fakeLive(page: Page, posts: Buffer[]) {
  await page.route('**/api/mode', (r) => r.fulfill({ json: { mode: 'gemini', reason: null, steps: { verified: 10, draft: 0 } } }));
  await page.route('**/api/coach', async (r) => {
    posts.push(r.request().postDataBuffer() ?? Buffer.alloc(0));
    await r.fulfill({ json: { kind: 'adaptive', mode: 'gemini', aiGenerated: true, verified: false, status: 'next_action', goalUnderstanding: 'Connect to Wi-Fi', screenSummary: 's', nextAction: `Click the Wi-Fi button (${posts.length}).`, whereToLook: 'Bottom right', why: 'It lists networks.', hint: 'Look for the signal icon.', clarifyingQuestion: null, progress: 'in_progress', platform: 'windows' } });
  });
}
const consent = async (page: Page) => {
  await page.getByRole('button', { name: /Create sanitized preview/ }).click();
  await page.getByLabel(/I have permission/).check();
  await page.getByLabel(/shows no passwords/).check();
};

test('share my screen → frame goes into the Privacy Shield → analysis; "I did it" captures a new frame without reopening the picker', async ({ page }) => {
  await stubShare(page); const posts: Buffer[] = []; await fakeLive(page, posts);
  await page.goto('/');
  await page.getByPlaceholder(/What would you like to do/).fill('I want to get on the internet');
  await page.getByRole('button', { name: 'Share my screen' }).click();
  await expect(page.getByRole('heading', { name: 'Privacy Shield' })).toBeVisible();
  await expect(page.getByText('You are sharing your screen.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Stop sharing' })).toBeVisible();
  await consent(page);
  await page.getByRole('button', { name: 'Use this screenshot' }).click();
  await page.getByRole('button', { name: 'Get help' }).click();
  await expect(page.locator('#next-h + p').filter({ hasText: 'Click the Wi-Fi button (1).' })).toBeVisible();
  expect(posts[0]!.includes(Buffer.from('name="image"'))).toBe(true);
  // step done: a new frame is captured and opened in the Privacy Shield, no second picker
  await page.getByRole('button', { name: 'I did it' }).click();
  await expect(page.getByRole('heading', { name: 'Privacy Shield' })).toBeVisible();
  expect(await get<number>(page, '__calls')).toBe(1);
  await consent(page);
  await page.getByRole('button', { name: 'Send this screenshot' }).click();
  await expect(page.locator('#next-h + p').filter({ hasText: 'Click the Wi-Fi button (2).' })).toBeVisible();
  expect(posts).toHaveLength(2);
  // ending the session stops every track
  await page.getByRole('button', { name: 'Finish session' }).click();
  expect(await get<number>(page, '__stopped')).toBeGreaterThanOrEqual(1);
  await expect(page.getByRole('button', { name: 'Stop sharing' })).toHaveCount(0);
});

test('Stop sharing stops all media tracks and keeps manual upload available', async ({ page }) => {
  await stubShare(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Share my screen' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Stop sharing' }).click();
  expect(await get<number>(page, '__stopped')).toBe(1);
  await expect(page.getByRole('button', { name: 'Stop sharing' })).toHaveCount(0);
  await page.getByRole('button', { name: /Add a screenshot/ }).click();
  await expect(page.locator('#file')).toBeAttached();
});

test('denied permission is explained and manual screenshot still works', async ({ page }) => {
  await stubShare(page, 'denied');
  await page.goto('/');
  await page.getByRole('button', { name: 'Share my screen' }).click();
  await expect(page.getByText(/not allowed, so nothing was shared/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Privacy Shield' })).toHaveCount(0);
  await page.getByRole('button', { name: /Add a screenshot/ }).click();
  await expect(page.getByRole('heading', { name: 'Privacy Shield' })).toBeVisible();
});

test('unsupported browser: sharing is disabled, upload remains', async ({ page }) => {
  await stubShare(page, 'unsupported');
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Share my screen' })).toBeDisabled();
  await page.getByRole('button', { name: /Add a screenshot/ }).click();
  await expect(page.getByRole('heading', { name: 'Privacy Shield' })).toBeVisible();
});

test('sharing ended from the browser bar is handled gracefully', async ({ page }) => {
  await stubShare(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Share my screen' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.evaluate(() => { const t = (window as unknown as { __tracks: MediaStreamTrack[] }).__tracks[0]!; t.stop(); t.dispatchEvent(new Event('ended')); t.onended?.(new Event('ended')); });
  await expect(page.getByRole('button', { name: 'Stop sharing' })).toHaveCount(0);
  await expect(page.getByText(/Screen sharing has stopped/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Share my screen' })).toBeEnabled();
});

test('read aloud: speak, stop, repeat; written instruction stays visible', async ({ page }) => {
  await stubShare(page); const posts: Buffer[] = []; await fakeLive(page, posts);
  await page.goto('/');
  await page.getByPlaceholder(/What would you like to do/).fill('internet');
  await page.getByRole('button', { name: 'Share my screen' }).click();
  await consent(page);
  await page.getByRole('button', { name: 'Use this screenshot' }).click();
  await page.getByRole('button', { name: 'Get help' }).click();
  await expect(page.locator('#next-h + p').filter({ hasText: 'Click the Wi-Fi button (1).' })).toBeVisible();
  await page.getByRole('button', { name: /Read aloud/ }).click();
  expect((await get<string[]>(page, '__spoken'))[0]).toContain('Click the Wi-Fi button (1).');
  await page.getByRole('button', { name: 'Stop reading' }).click();
  await page.getByRole('button', { name: 'Repeat' }).click();
  expect(await get<string[]>(page, '__spoken')).toHaveLength(2);
  await expect(page.locator('#next-h + p').filter({ hasText: 'Click the Wi-Fi button (1).' })).toBeVisible();
});
