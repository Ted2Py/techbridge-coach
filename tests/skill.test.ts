import { describe, expect, it } from 'vitest';
import { matchSkill } from '@/lib/intent';
import { DEFAULT_CONTENT, type Content } from '@/lib/retrieval';
import { buildSkillCard, hintFor, stepsForSkill, suggestAssistance } from '@/lib/skill';

const drafts: Content = {
  steps: DEFAULT_CONTENT.steps.map((s) => ({ ...s, status: 'draft' as const, osVerified: null, deviceVerified: null, verifiedDate: null })),
  sources: DEFAULT_CONTENT.sources.map((s) => ({ ...s, reviewedDate: null })),
};
const verified: Content = {
  steps: DEFAULT_CONTENT.steps.map((s) => ({ ...s, status: 'verified', osVerified: 't', deviceVerified: 't', verifiedDate: '2026-12-20' })),
  sources: DEFAULT_CONTENT.sources.map((s) => ({ ...s, reviewedDate: '2026-12-20' })),
};

describe('skill steps, hints, card', () => {
  it('orders steps by the screen chain', () => {
    expect(stepsForSkill('windows', 'win-text-size', { allowDraft: true }).map((s) => s.id)).toEqual(['win-text-size-01-open-accessibility', 'win-text-size-02-open-text-size', 'win-text-size-03-drag-slider']);
  });
  it('drafts are withheld unless allowed; other platforms never leak in', () => {
    expect(stepsForSkill('windows', 'win-text-size', { allowDraft: false }, drafts)).toEqual([]);
    expect(stepsForSkill('ios', 'win-text-size', { allowDraft: true }, drafts)).toEqual([]);
    expect(stepsForSkill('windows', 'win-text-size', { allowDraft: false }, verified)).toHaveLength(3);
  });
  it('hints get more specific, and only the last one is the full instruction', () => {
    const s = stepsForSkill('windows', 'win-text-size', { allowDraft: true })[1]!;
    expect(hintFor(s, 1)).not.toContain('Text size"');
    expect(hintFor(s, 2)).toContain('"Text size"');
    expect(hintFor(s, 3)).toBe(s.instruction);
  });
  it('assistance is suggested from what happened', () => {
    expect(suggestAssistance([0, 0, 0])).toBe('Independent');
    expect(suggestAssistance([0, 2, 1])).toBe('With hints');
    expect(suggestAssistance([0, 3, 0])).toBe('With full help');
  });
  it('the shipped Windows content is verified and the card says so', () => {
    const c = buildSkillCard({ platform: 'windows', platformLabel: 'Windows 11', goal: 'win-text-size', title: 'x', assistance: 'Independent', date: 'd', allowDraft: false });
    expect(c.verification).toBe('verified');
    expect(c.sources.every((s) => s.reviewed)).toBe(true);
  });
  it('card is marked draft unless every step is verified, and carries sources', () => {
    const base = { platform: 'windows' as const, platformLabel: 'Windows 11', goal: 'win-text-size' as const, title: 'Make text bigger', assistance: 'Independent' as const, date: '2026-12-14' };
    const d = buildSkillCard({ ...base, allowDraft: true, content: drafts });
    expect(d.verification).toBe('draft');
    expect(d.steps).toHaveLength(3);
    expect(d.sources[0]).toMatchObject({ reviewed: false });
    expect(buildSkillCard({ ...base, allowDraft: false, content: verified }).verification).toBe('verified');
    expect(buildSkillCard({ ...base, allowDraft: false, content: drafts }).steps).toEqual([]);
    expect(buildSkillCard({ ...base, allowDraft: true, content: drafts, learnerName: '  Rose  ' }).learnerName).toBe('Rose');
  });
});

describe('natural-language goal mapping', () => {
  it('maps plain requests to supported skills for the chosen device', () => {
    expect(matchSkill('I cannot read the small words', 'windows')).toBe('win-text-size');
    expect(matchSkill('my mouse arrow is hard to find', 'windows')).toBe('win-pointer-size');
    expect(matchSkill('can I zoom the screen', 'windows')).toBe('win-magnifier');
    expect(matchSkill('a warning says call this number', 'windows')).toBe('popup-check');
    expect(matchSkill('turn on the torch', 'ios')).toBe('flashlight');
  });
  it('returns null for unsupported or empty requests, and never crosses platforms', () => {
    expect(matchSkill('print a photo', 'windows')).toBeNull();
    expect(matchSkill('book a flight', 'windows')).toBeNull();
    expect(matchSkill('', 'windows')).toBeNull();
    expect(matchSkill('turn on the torch', 'windows')).toBeNull();
  });
});
