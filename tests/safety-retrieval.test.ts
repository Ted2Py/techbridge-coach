import { describe, expect, it } from 'vitest';
import { getCandidates, getSource, SOURCES, STEPS } from '@/lib/retrieval';
import { screenText } from '@/lib/safety';
import { readVisionConfig } from '@/lib/config';

describe('screenText (deterministic precheck)', () => {
  it.each([
    'my password is', 'enter the verification code', 'pay with gift card', 'install anydesk for remote access',
    'Your iPhone is infected, call support now', 'reset my Apple ID account',
  ])('flags: %s', (t) => expect(screenText(t).risky).toBe(true));
  it.each(['make the words bigger', 'the text is too small', 'Display & Brightness', ''])('allows: %s', (t) =>
    expect(screenText(t).risky).toBe(false));
});

describe('retrieval', () => {
  it('only returns draft steps when explicitly allowed', () => {
    expect(getCandidates('text-size', { allowDraft: false })).toHaveLength(0); // all steps are unverified drafts
    expect(getCandidates('text-size', { allowDraft: true })).toHaveLength(3);
  });
  it('never falls back to other tasks or disabled tasks', () => {
    expect(getCandidates('dark-mode', { allowDraft: true })).toEqual([]);
    expect(getCandidates('suspicious', { allowDraft: true })).toEqual([]);
  });
  it('every step has a source and unique ids; sources are https apple.com', () => {
    expect(new Set(STEPS.map((s) => s.id)).size).toBe(STEPS.length);
    for (const s of STEPS) expect(getSource(s.sourceId)).toBeDefined();
    for (const s of SOURCES) expect(new URL(s.url).hostname).toBe('support.apple.com');
  });
  it('draft steps never claim verification', () => {
    for (const s of STEPS.filter((x) => x.status === 'draft')) expect(s.osVerified).toBeNull();
  });
});

describe('readVisionConfig', () => {
  it('defaults to fixture', () => expect(readVisionConfig({})).toMatchObject({ ok: true, provider: 'fixture' }));
  it('rejects non-loopback live endpoints and missing model', () => {
    expect(readVisionConfig({ VISION_PROVIDER: 'local', VISION_MODEL: 'm', VISION_BASE_URL: 'http://example.com/v1' }).ok).toBe(false);
    expect(readVisionConfig({ VISION_PROVIDER: 'local', VISION_MODEL: 'm', VISION_BASE_URL: 'https://127.0.0.1/v1' }).ok).toBe(false);
    expect(readVisionConfig({ VISION_PROVIDER: 'local', VISION_BASE_URL: 'http://127.0.0.1:1/v1' }).ok).toBe(false);
  });
  it('accepts loopback and never allows drafts in live mode', () => {
    const c = readVisionConfig({ VISION_PROVIDER: 'local', VISION_MODEL: 'm', VISION_BASE_URL: 'http://localhost:11434/v1', ALLOW_UNVERIFIED_STEPS: 'true' });
    expect(c).toMatchObject({ ok: true, provider: 'local', allowDraftSteps: false });
  });
  it('rejects unimplemented providers', () => expect(readVisionConfig({ VISION_PROVIDER: 'approved-api' }).ok).toBe(false));
});
