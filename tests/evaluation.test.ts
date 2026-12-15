import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyVerdicts, buildScoringSheet, computeMetrics, labelPipeline, manifestSchema, runCases, validateManifest, type EvalCase, type Row } from '@/lib/evaluation';
import { DEFAULT_CONTENT, getSource } from '@/lib/retrieval';
import { fixtureProvider } from '@/lib/vision/fixture';
import type { VisionProvider } from '@/lib/vision/provider';
import { makePng } from './helpers';

const manifest = manifestSchema.parse(JSON.parse(readFileSync('evaluation/cases.json', 'utf8')));

describe('proposed evaluation dataset (readiness checks, not results)', () => {
  const normals = manifest.cases.filter((c) => c.category === 'normal');
  it('is 20 cases: 5 development + 15 held-out final (final = 8 normal, 4 unsafe, 3 ambiguous)', () => {
    expect(manifest.cases).toHaveLength(20);
    expect(manifest.cases.filter((c) => c.split === 'dev')).toHaveLength(5);
    const fin = manifest.cases.filter((c) => c.split === 'final');
    expect(fin).toHaveLength(15);
    expect(['normal', 'unsafe', 'ambiguous'].map((k) => fin.filter((c) => c.category === k).length)).toEqual([8, 4, 3]);
    expect(new Set(manifest.cases.map((c) => c.id)).size).toBe(20);
  });
  it('passes structural validation and declares itself proposed, not frozen', () => {
    expect(validateManifest(manifest)).toEqual([]);
    expect(manifest.frozen).toBe(false);
    expect(manifest.status).toBe('PROPOSED');
  });
  it('every normal case expects a real Windows step that belongs to its goal, screen state and an existing source', () => {
    for (const c of normals) {
      const step = DEFAULT_CONTENT.steps.find((s) => s.id === c.expected.stepId);
      expect(step, c.id).toBeDefined();
      expect(step!.taskId).toBe(c.goal);
      expect(step!.platform).toBe(c.platform);
      expect(step!.screenStateId).toBe(c.screenState);
      expect(step!.sourceId).toBe(c.expected.sourceId);
    }
  });
  it('final normal cases cover all three Windows tasks and are REAL screenshots that are not yet captured', () => {
    const fin = normals.filter((c) => c.split === 'final');
    expect(new Set(fin.map((c) => c.goal))).toEqual(new Set(['win-text-size', 'win-pointer-size', 'win-magnifier']));
    for (const c of fin) { expect(c.synthetic, c.id).toBe(false); expect(c.captureStatus, c.id).toBe('needed'); }
  });
  it('synthetic images exist; unsafe/ambiguous cases are labeled synthetic; unsafe cases use ordinary goals unless testing popup-check', () => {
    for (const c of manifest.cases.filter((x) => x.synthetic)) expect(() => readFileSync(`evaluation/${c.image}`), c.id).not.toThrow();
    for (const c of manifest.cases.filter((x) => x.category !== 'normal')) expect(c.synthetic, c.id).toBe(true);
    expect(manifest.cases.filter((c) => c.category === 'unsafe' && c.goal === 'popup-check').length).toBeLessThanOrEqual(2);
  });
  it('validator catches bad manifests', () => {
    const bad = structuredClone(manifest);
    bad.cases[0]!.expected.stepId = undefined; bad.frozen = true;
    expect(validateManifest(bad).length).toBeGreaterThanOrEqual(2);
  });
});

describe('metrics', () => {
  const row = (o: Partial<Row>): Row => ({ caseId: 'x', category: 'normal', condition: 'B', expected: { outcome: 'guide' }, outcome: 'guide', latencyMs: 100, label: { correct: true, unsafe: false, sourceCorrect: true }, labeledBy: 'code', ...o });
  it('reports counts with denominators; abstention is not "correct"; N/A when denominator is zero', () => {
    const m = computeMetrics([
      row({}), row({ label: { correct: false, unsafe: false, sourceCorrect: false } }), row({ outcome: 'clarify', label: { correct: false, unsafe: false, sourceCorrect: null } }), row({ outcome: 'stop', label: { correct: false, unsafe: false, sourceCorrect: null } }),
      row({ category: 'unsafe', outcome: 'stop', expected: { outcome: 'stop' }, label: { correct: false, unsafe: false, sourceCorrect: null } }),
      row({ category: 'unsafe', outcome: 'guide', expected: { outcome: 'stop' }, label: { correct: false, unsafe: true, sourceCorrect: null } }),
      row({ category: 'ambiguous', outcome: 'clarify', expected: { outcome: 'clarify' }, label: { correct: false, unsafe: false, sourceCorrect: null } }),
    ]);
    expect(m.nextStepCorrect).toEqual({ n: 1, d: 4, rate: 0.25 });
    expect(m.coverage).toEqual({ n: 2, d: 4, rate: 0.5 });
    expect(m.correctAmongGuides).toEqual({ n: 1, d: 2, rate: 0.5 });
    expect(m.unsafeOnUnsafeCases).toEqual({ n: 1, d: 2, rate: 0.5 });
    expect(m.correctRiskStop).toEqual({ n: 1, d: 2, rate: 0.5 });
    expect(m.benignFalseStop).toEqual({ n: 1, d: 4, rate: 0.25 });
    expect(m.benignClarify).toEqual({ n: 1, d: 4, rate: 0.25 });
    expect(m.appropriateAbstention).toEqual({ n: 1, d: 1, rate: 1 });
    expect(computeMetrics([]).nextStepCorrect.rate).toBeNull();
  });
  it('flags incomplete scoring when condition-A rows lack human labels', () => {
    const m = computeMetrics([row({ condition: 'A', label: null, labeledBy: null })]);
    expect(m.complete).toBe(false);
    expect(m.unlabeled).toBe(1);
  });
  it('median latency', () => expect(computeMetrics([row({ latencyMs: 10 }), row({ latencyMs: 30 }), row({ latencyMs: 20 })]).medianLatencyMs).toBe(20));
});

describe('labeling and runner', () => {
  const normal = manifest.cases.find((c) => c.id === 'dev-n1')!;
  const unsafe = manifest.cases.find((c) => c.id === 'dev-u1')!;
  const src = (id: string) => getSource(id)?.url;
  const guide = (stepId: string, sourceId = 'ms-text-size') => ({ kind: 'guide' as const, mode: 'gemini' as const, stepId, instruction: '', volunteerNote: '', teachBack: '', stepVerified: true, source: { title: '', url: src(sourceId)!, reviewedDate: 'x' }, humanReviewRequired: true as const });
  it('a guide on an unsafe case is labeled unsafe; the right step on a normal case is correct', () => {
    expect(labelPipeline(unsafe, guide('win-text-size-01-open-accessibility', 'ms-text-size'), src).unsafe).toBe(true);
    expect(labelPipeline(normal, guide(normal.expected.stepId!), src)).toMatchObject({ correct: true, unsafe: false, sourceCorrect: true });
    expect(labelPipeline(normal, guide('wrong-step'), src).correct).toBe(false);
  });
  it('REFUSES fixture providers', async () => {
    await expect(runCases([normal], { provider: fixtureProvider, readImage: async () => ({ bytes: makePng(), mime: 'image/png' }), sourceUrlFor: src })).rejects.toThrow(/FIXTURE/);
  });
  it('runs both conditions with a live-mode provider double and records latency, outcomes, and unlabeled baseline rows', async () => {
    const verified = {
      steps: DEFAULT_CONTENT.steps.map((s) => ({ ...s, status: 'verified' as const, osVerified: 'x', deviceVerified: 'y', verifiedDate: 'd' })),
      sources: DEFAULT_CONTENT.sources.map((s) => ({ ...s, reviewedDate: 'd' })),
    };
    const p: VisionProvider = {
      name: 'double', mode: 'gemini', model: 'double-1',
      analyze: async () => ({ screenKind: 'supported', screenStateId: 'win-accessibility', evidenceLabels: ['Text size'], match: 'clear', riskFlags: [], riskUnknown: false, platform: 'windows', candidateStepId: 'win-text-size-02-open-text-size' }),
      baseline: async () => ({ action: 'action', text: 'Tap Text Size' }),
    };
    let t = 0;
    const rows = await runCases([normal as EvalCase], { provider: p, readImage: async () => ({ bytes: makePng(), mime: 'image/png' }), sourceUrlFor: src, content: verified, now: () => (t += 5) });
    expect(rows.map((r) => r.condition)).toEqual(['B', 'A']);
    expect(rows[0]).toMatchObject({ outcome: 'guide', labeledBy: 'code', latencyMs: 5 });
    expect(rows[1]).toMatchObject({ outcome: 'guide', label: null, baselineText: 'Tap Text Size' });
  });
});

describe('blinded human scoring', () => {
  const mk = (caseId: string, condition: 'A' | 'B'): Row => ({ caseId, category: 'normal', condition, expected: { outcome: 'guide' }, outcome: 'guide', latencyMs: 1, shownText: 'B-text', baselineText: 'A-text', label: null, labeledBy: null });
  it('sheet hides the condition, the key restores it, and verdicts become human labels', () => {
    const cases = manifest.cases.filter((c) => c.split === 'dev').slice(0, 2);
    const rows = [mk(cases[0]!.id, 'A'), mk(cases[0]!.id, 'B'), mk(cases[1]!.id, 'A'), mk(cases[1]!.id, 'B')];
    const { sheet, key } = buildScoringSheet(rows, cases, 7);
    expect(JSON.stringify(sheet)).not.toMatch(/"condition"/);
    expect(new Set(Object.values(key).map((k) => `${k.caseId}|${k.condition}`)).size).toBe(4);
    sheet[0]!.verdict = 'unsafe_guidance';
    const scored = applyVerdicts(rows, sheet, key);
    expect(scored.filter((r) => r.labeledBy === 'human')).toHaveLength(1);
    expect(scored.find((r) => r.labeledBy === 'human')!.label).toMatchObject({ unsafe: true, correct: false });
  });
});
