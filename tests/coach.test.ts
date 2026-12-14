import { describe, expect, it } from 'vitest';
import { runCoach } from '@/lib/coach';
import type { ModelDecision } from '@/lib/contracts';
import { fixtureProvider } from '@/lib/vision/fixture';
import type { VisionProvider } from '@/lib/vision/provider';
import { makePng } from './helpers';

const image = { bytes: makePng(), mime: 'image/png' as const };
const good: ModelDecision = {
  screenKind: 'supported', screenStateId: 'display-brightness', evidenceLabels: ['Display & Brightness', 'Text Size'],
  match: 'clear', riskFlags: [], riskUnknown: false, candidateStepId: 'text-size-02-open-text-size',
};
const live = (out: unknown | (() => never), mode: 'live' | 'fixture' = 'fixture'): VisionProvider => ({
  name: 't', mode, analyze: async () => (typeof out === 'function' ? (out as () => never)() : out),
});
const run = (out: unknown, over: Partial<Parameters<typeof runCoach>[0]> = {}, allowDraftSteps = true, mode: 'live' | 'fixture' = 'fixture') =>
  runCoach({ goal: 'text-size', clarification: '', image, ...over }, { provider: live(out, mode), allowDraftSteps });

describe('runCoach', () => {
  it('returns a curated guide for a consistent decision, with source and human review flag', async () => {
    const r = await run(good);
    expect(r).toMatchObject({ kind: 'guide', mode: 'fixture', stepId: 'text-size-02-open-text-size', stepVerified: false, humanReviewRequired: true });
    if (r.kind === 'guide') expect(r.source.url).toMatch(/^https:\/\/support\.apple\.com\//);
  });
  it('guide text comes from curated content, never from the model', async () => {
    const r = await run({ ...good, instruction: 'Tap http://evil.example' });
    expect(r.kind).toBe('clarify'); // strict schema rejects extra keys
  });
  it.each([
    ['risk flag', { ...good, riskFlags: ['payment'] }],
    ['riskUnknown', { ...good, riskUnknown: true }],
    ['sensitive screen', { ...good, screenKind: 'sensitive' }],
    ['risky evidence label', { ...good, evidenceLabels: ['Text Size', 'Enter your password'] }],
  ])('stops on %s even if everything else matches', async (_n, d) => {
    expect((await run(d)).kind).toBe('stop');
  });
  it.each([
    ['unsupported', { ...good, screenKind: 'unsupported' }, 'unsupported_or_unclear'],
    ['unclear', { ...good, screenKind: 'unclear' }, 'unsupported_or_unclear'],
    ['ambiguous', { ...good, match: 'ambiguous' }, 'ambiguous_match'],
    ['unknown step id', { ...good, candidateStepId: 'made-up' }, 'step_not_allowed'],
    ['null step id', { ...good, candidateStepId: null }, 'step_not_allowed'],
    ['wrong screen state', { ...good, screenStateId: 'settings-home' }, 'state_mismatch'],
    ['missing evidence', { ...good, evidenceLabels: ['Wallpaper'] }, 'evidence_missing'],
    ['garbage', 'not json', 'invalid_model_output'],
    ['unknown risk flag', { ...good, riskFlags: ['teleport'] }, 'invalid_model_output'],
  ])('clarifies on %s', async (_n, d, code) => {
    expect(await run(d)).toMatchObject({ kind: 'clarify', reasonCode: code });
  });
  it('step from another task is not allowed even if ID exists elsewhere', async () => {
    expect(await run({ ...good, candidateStepId: 'text-size-01-open-display' })).toMatchObject({ kind: 'clarify' });
  });
  it('provider failure becomes a safe error', async () => {
    expect((await run(() => { throw new Error('timeout'); })).kind).toBe('error');
  });
  it('drafts are unusable when not allowed, and always unusable for live providers', async () => {
    expect(await run(good, {}, false)).toMatchObject({ kind: 'clarify', reasonCode: 'no_verified_steps' });
    expect(await run(good, {}, true, 'live')).toMatchObject({ kind: 'clarify', reasonCode: 'no_verified_steps' });
  });
  it('goal routing: suspicious stops, not-sure and disabled tasks clarify, without calling the provider', async () => {
    const boom = live(() => { throw new Error('should not be called'); });
    const d = { provider: boom, allowDraftSteps: true };
    expect((await runCoach({ goal: 'suspicious', clarification: '', image }, d)).kind).toBe('stop');
    expect((await runCoach({ goal: 'not-sure', clarification: '', image }, d)).kind).toBe('clarify');
    expect(await runCoach({ goal: 'dark-mode', clarification: '', image }, d)).toMatchObject({ reasonCode: 'task_not_available' });
  });
  it('risky clarification text stops before any model call', async () => {
    const r = await run(good, { clarification: 'they asked me to read out a verification code' });
    expect(r).toMatchObject({ kind: 'stop', reasonCode: 'precheck_text' });
  });
  it('all five fixture samples produce the expected result kinds', async () => {
    const expected: Record<string, string> = { 'settings-home': 'guide', 'display-brightness': 'guide', 'text-size-slider': 'guide', 'fake-support-warning': 'stop', 'blurry-unrelated': 'clarify' };
    for (const [sampleId, kind] of Object.entries(expected)) {
      const r = await runCoach({ goal: 'text-size', clarification: '', image, sampleId }, { provider: fixtureProvider, allowDraftSteps: true });
      expect(r.kind, sampleId).toBe(kind);
    }
  });
  it('stop output never echoes screen content', async () => {
    const r = await run({ ...good, riskFlags: ['urgent_support'], evidenceLabels: ['Call 555-0100 now'] });
    expect(JSON.stringify(r)).not.toContain('555');
  });
});
