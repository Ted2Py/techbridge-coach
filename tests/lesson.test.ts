import { describe, expect, it } from 'vitest';
import { cleanLesson, lessonPrompt, lessonRequestSchema, sessionLesson } from '@/lib/lesson';
import { handleLesson } from '@/lib/lesson-handler';
import { scrubPrivate } from '@/lib/scrub';
import { contextFor, lessonPractice, practiceItems, type Turn } from '@/lib/session';
import type { VisionProvider } from '@/lib/vision/provider';

const req = lessonRequestSchema.parse({ goal: 'Join the Zoom meeting my teacher emailed me', context: [{ role: 'user', text: 'The Zoom invitation is in Gmail' }], steps: ['Open Gmail.', 'Open the invitation email.', 'Click the Join link.'] });
const good = { reusable: true, title: 'How to join a Zoom meeting from an email', objective: 'Join a meeting from an invitation.', steps: [{ instruction: 'Open your email.', objective: 'Find the invitation.', hint1: 'Look for the inbox.', hint2: 'Open the mail app.' }], cardTips: ['Check the sender first.'] };

const turn = (id: number, ask: string, result: unknown, mark: Turn['mark'] = 'done'): Turn => ({ id, ask, result: result as Turn['result'], mark, hasShot: false });
const next = (text: string, why = 'It leads to the invitation.') => ({ kind: 'adaptive', mode: 'gemini', status: 'next_action', nextAction: text, whereToLook: 'Top left', why, hint: 'Look up', clarifyingQuestion: null });

describe('scrubPrivate', () => {
  it('removes emails, links, dates and long numbers', () => {
    const t = scrubPrivate('Mail bob@example.com about https://zoom.us/j/123456789 on 12/5/2026 at 3:30 pm, call 555-123-4567');
    expect(t).not.toMatch(/bob@|zoom\.us\/j|2026|3:30|4567/);
  });
});

describe('lesson validation', () => {
  it('accepts a clean general lesson and scrubs private values', () => {
    const l = cleanLesson({ ...good, title: 'Join the meeting sent to bob@example.com' }, req)!;
    expect(l.title).not.toContain('bob@');
  });
  it('rejects malformed, too long, or unsafe model output', () => {
    expect(cleanLesson({ nope: 1 }, req)).toBeNull();
    expect(cleanLesson({ ...good, steps: Array(8).fill(good.steps[0]) }, req)).toBeNull();
    expect(cleanLesson({ ...good, steps: [{ ...good.steps[0], instruction: 'Tell me your password' }] }, req)).toBeNull();
  });
  it('allows a one-time task with no steps', () => {
    expect(cleanLesson({ ...good, reusable: false, steps: [] }, req)?.reusable).toBe(false);
  });
  it('prompt is grounded in confirmed steps and forbids invention and private details', () => {
    const p = lessonPrompt(req);
    expect(p).toContain('Open the invitation email.');
    expect(p).toMatch(/Never invent/);
    expect(p).toMatch(/Remove names, email addresses/);
    expect(p).toContain('Zoom invitation is in Gmail');
  });
  it('session fallback uses only the confirmed steps and objectives do not reveal the step', () => {
    const l = sessionLesson(req);
    expect(l.steps.map((s) => s.instruction)).toEqual(req.steps);
    expect(lessonPractice(l)[0]!.objective).not.toContain('Open Gmail');
  });
});

describe('POST /api/lesson', () => {
  const cfg = (provider: 'fixture' | 'gemini') => (provider === 'fixture'
    ? { ok: true, provider: 'fixture', allowDraftSteps: true, extraHosts: [] } : { ok: true, provider: 'gemini', apiKey: 'k', model: 'm', allowDraftSteps: false, extraHosts: [] }) as never;
  const post = (body: unknown, headers: Record<string, string> = {}) => new Request('http://localhost:3000/api/lesson', { method: 'POST', headers: { host: 'localhost:3000', origin: 'http://localhost:3000', 'sec-fetch-site': 'same-origin', 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const prov = (fn: () => Promise<unknown>): VisionProvider => ({ name: 'x', mode: 'gemini', analyze: async () => ({}), lesson: fn });

  it('returns an AI lesson, labelled unverified', async () => {
    const r = await (await handleLesson(post(req), cfg('gemini'), prov(async () => good), { limiter: () => true })).json();
    expect(r).toMatchObject({ kind: 'lesson', source: 'ai', aiGenerated: true, verified: false });
  });
  it('falls back gracefully when generation throws or is invalid', async () => {
    for (const fn of [async () => { throw new Error('boom'); }, async () => ({ junk: true })]) {
      const r = await (await handleLesson(post(req), cfg('gemini'), prov(fn), { limiter: () => true })).json();
      expect(r).toMatchObject({ kind: 'lesson', source: 'session', aiGenerated: false, verified: false });
    }
  });
  it('fixture mode never calls a model', async () => {
    const r = await (await handleLesson(post(req), cfg('fixture'), prov(async () => { throw new Error('should not run'); }))).json();
    expect(r.source).toBe('session');
  });
  it('applies the same access rules', async () => {
    expect((await handleLesson(post(req, { origin: 'http://evil.test' }), cfg('gemini'), prov(async () => good))).status).toBe(403);
    expect((await handleLesson(post({ goal: '' }), cfg('gemini'), prov(async () => good), { limiter: () => true })).status).toBe(400);
  });
});

describe('contextFor keeps the conversation across many turns', () => {
  it('keeps goal and learner explanation, skips automatic asks, stays bounded and scrubbed', () => {
    const turns: Turn[] = [turn(1, 'Join my Zoom meeting', next('Open Gmail.'))];
    turns.push(turn(2, 'The Zoom invitation is in Gmail, sent by bob@example.com', { kind: 'adaptive', mode: 'gemini', status: 'needs_clarification', nextAction: null, clarifyingQuestion: 'Which inbox?' }, 'pending'));
    for (let i = 3; i < 30; i++) turns.push(turn(i, 'I did that step. What should I do next?', next(`Step ${i}.`)));
    const c = contextFor(turns);
    expect(c.length).toBeLessThanOrEqual(14);
    expect(c[0]!.text).toBe('Join my Zoom meeting');
    expect(c.some((x) => x.text.includes('invitation is in Gmail'))).toBe(true);
    expect(JSON.stringify(c)).not.toContain('bob@');
    expect(c.some((x) => x.text.startsWith('I did that step'))).toBe(false);
    expect(c.some((x) => x.text === 'Which inbox?')).toBe(true);
  });
  it('practice items carry an objective that is not the solution', () => {
    const p = practiceItems([turn(1, 'x', next('Click Join.', 'It starts the meeting.'))]);
    expect(p[0]!.objective).toContain('It starts the meeting');
    expect(p[0]!.objective).not.toContain('Click Join');
  });
});
