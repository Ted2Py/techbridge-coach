import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createPreview } from './helpers';

/** Everything synthetic: mocked /api endpoints, a stub SpeechRecognition, a generated image file. No screen is ever captured. */
async function setup(page: Page, lesson?: Record<string, unknown>) {
  const forms: string[] = [];
  let n = 0;
  await page.route('**/api/mode', (r) => r.fulfill({ json: { mode: 'gemini', reason: null, steps: { verified: 10, draft: 0 } } }));
  await page.route('**/api/coach', (r) => {
    n++; forms.push(r.request().postData() ?? '');
    return r.fulfill({ json: { kind: 'adaptive', mode: 'gemini', aiGenerated: true, verified: false, status: 'next_action', goalUnderstanding: 'Join a Zoom meeting', screenSummary: 's', nextAction: `Step number ${n}.`, whereToLook: 'Top left', why: 'It gets you closer to the meeting.', hint: 'h', clarifyingQuestion: null, progress: n >= 2 ? 'complete' : 'in_progress', platform: 'windows' } });
  });
  await page.route('**/api/lesson', (r) => r.fulfill({ json: lesson ?? { kind: 'lesson', source: 'ai', aiGenerated: true, verified: false, lesson: { reusable: true, title: 'How to join a Zoom meeting from an email', objective: 'Join a meeting from an invitation.', steps: [{ instruction: 'Open the invitation email.', objective: 'Find the email that has the meeting link.', hint1: 'Start in your inbox.', hint2: 'Search for the word Zoom.' }, { instruction: 'Click the Join link.', objective: 'Enter the meeting.', hint1: 'Look in the email body.', hint2: 'It is a blue link.' }], cardTips: ['Check who sent it.'] } } }));
  await page.addInitScript(() => {
    (window as unknown as Record<string, unknown>).SpeechRecognition = class {
      onresult: ((e: unknown) => void) | null = null; onend: (() => void) | null = null; onerror: (() => void) | null = null;
      start() { setTimeout(() => { this.onresult?.({ results: [[{ transcript: "I'm done" }]] }); this.onend?.(); }, 20); }
      stop() { /* noop */ }
    };
  });
  return forms;
}

test('home voice: what you say fills the question box for review and nothing is sent', async ({ page }) => {
  const forms = await setup(page);
  await page.goto('/');
  await page.getByRole('button', { name: /Talk/ }).click();
  await expect(page.getByText(/uses your microphone only while you talk/)).toBeVisible();
  await page.getByRole('button', { name: 'Start listening' }).click();
  await expect(page.getByText(/I heard/)).toBeVisible();
  await page.getByRole('button', { name: 'Use this text' }).click();
  await expect(page.getByPlaceholder(/What would you like to do/)).toHaveValue("I'm done");   // even a command-like phrase is just text here
  expect(forms).toHaveLength(0);
  await page.getByPlaceholder(/What would you like to do/).fill('Join my Zoom meeting');        // typing still works
  await expect(page.getByRole('button', { name: 'Get help' })).toBeEnabled();
});

async function toWorkspace(page: Page, ask: string) {
  await page.goto('/');
  await page.getByPlaceholder(/What would you like to do/).fill(ask);
  await page.getByRole('button', { name: 'Add a screenshot' }).click();
  await page.locator('[role=dialog] input[type=file]').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: await makePng() });
  await createPreview(page);
  const cb = page.getByLabel(/I understand this picture will be sent/); if (await cb.count()) await cb.check();
  await page.getByRole('button', { name: 'Use this screenshot' }).click();
  await page.getByRole('button', { name: 'Get help' }).click();
  await expect(page.locator('#next-h + p')).toHaveText('Step number 1.');
}
const makePng = async () => readFileSync('public/demo/wifi-flyout.png');

test('conversation context persists across turns; practice shows the objective before any hint; second person wording', async ({ page }) => {
  const forms = await setup(page);
  await toWorkspace(page, 'Join my Zoom meeting. The Zoom invitation is in Gmail.');
  await page.getByRole('button', { name: 'I did it' }).click();            // a NEW screenshot: the conversation must travel with it
  await page.locator('[role=dialog] input[type=file]').setInputFiles({ name: 'y.png', mimeType: 'image/png', buffer: await makePng() });
  await createPreview(page);
  const cb2 = page.getByLabel(/I understand this picture will be sent/); if (await cb2.count()) await cb2.check();
  await page.getByRole('button', { name: 'Send this screenshot' }).click();
  await expect(page.locator('#next-h + p')).toHaveText('Step number 2.');
  expect(forms).toHaveLength(2);
  expect(forms[0]).toContain('name="context"');
  expect(forms[1]).toContain('The Zoom invitation is in Gmail');        // survived the screenshot change
  expect(forms[1]).toContain('Join my Zoom meeting');
  expect(forms[1]!.split('name="context"')[1]).not.toContain('I did that step');   // automatic asks are not repeated as "facts"
  await page.getByRole('button', { name: 'Finish session' }).click();
  await expect(page.getByRole('heading', { name: /You finished/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Practice now' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Save a reusable guide' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Finish', exact: true })).toBeVisible();
  await expect(page.getByText(/Not independently verified/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Practice now' }).click();
  await expect(page.getByText('Find the email that has the meeting link.')).toBeVisible();   // objective first
  await expect(page.getByText('Open the invitation email.')).toHaveCount(0);                  // solution withheld
  await expect(page.getByText(/Hint 1/)).toHaveCount(0);
  await expect(page.getByText(/learner|volunteer/i)).toHaveCount(0);                          // second person only
  await page.getByRole('button', { name: 'Show a hint' }).click();
  await expect(page.getByText('Start in your inbox.')).toBeVisible();
  await page.getByRole('button', { name: 'I finished this step' }).click();
  await page.getByRole('button', { name: 'I finished the last step' }).click();
  await expect(page.getByText('How did it go for you?')).toBeVisible();
  await expect(page.getByText(/learner|volunteer/i)).toHaveCount(0);
});

test('reusable guide card and one-time tasks may skip practice', async ({ page }) => {
  await setup(page, { kind: 'lesson', source: 'ai', aiGenerated: true, verified: false, lesson: { reusable: false, title: 'One time task', objective: 'Nothing to repeat.', steps: [], cardTips: [] } });
  await toWorkspace(page, 'Send this one file today');
  await page.getByRole('button', { name: 'I did it' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Finish session' }).click();
  await expect(page.getByText(/one-time task/)).toBeVisible();
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Learn it once/ })).toBeVisible();
});

test('Cover private areas shows the picture immediately, without clicking it', async ({ page }) => {
  await setup(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Add a screenshot' }).click();
  await page.locator('[role=dialog] input[type=file]').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: await makePng() });
  await createPreview(page);
  await page.getByRole('button', { name: 'Cover private areas' }).click();
  const drawn = await page.locator('canvas[role=img]').evaluate((c: HTMLCanvasElement) => { const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] !== 0) return true; return false; });
  expect(drawn).toBe(true);
});
