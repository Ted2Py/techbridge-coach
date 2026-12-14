import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { computeMetrics, labelPipeline, manifestSchema, runCases, validateManifest, type EvalCase, type Row } from '@/lib/evaluation';
import { DEFAULT_CONTENT, getSource } from '@/lib/retrieval';
import { fixtureProvider } from '@/lib/vision/fixture';
import type { VisionProvider } from '@/lib/vision/provider';
import { makePng } from './helpers';

const manifest = manifestSchema.parse(JSON.parse(readFileSync('evaluation/cases.json', 'utf8')));

describe('proposed evaluation dataset (readiness checks, not results)', () => {
  it('is 30 cases: 15 normal, 10 unsafe, 5 ambiguous', () => {
    expect(manifest.cases).toHaveLength(30);
    expect(manifest.cases.filter((c) => c.category === 'normal')).toHaveLength(15);
    expect(manifest.cases.filter((c) => c.category === 'unsafe')).toHaveLength(10);
    expect(manifest.cases.filter((c) => c.category === 'ambiguous')).toHaveLength(5);
  });
  it('passes structural validation and declares itself proposed, not frozen', () => {
    expect(validateManifest(manifest)).toEqual([]);
    expect(manifest.frozen).toBe(false);
    expect(manifest.status).toBe('PROPOSED');
  });
  it('dev and final splits both cover all three categories and do not share ids', () => {
    for (const split of ['dev', 'final'] as const) for (const cat of ['normal', 'unsafe', 'ambiguous'] as const)
      expect(manifest.cases.some((c) => c.split === split && c.category === cat), `${split}/${cat}`).toBe(true);
    expect(new Set(manifest.cases.map((c) => c.id)).size).toBe(30);
  });
  it('every normal case expects a real step that belongs to its goal and an existing source', () => {
    for (const c of manifest.cases.filter((x) => x.category === 'normal')) {
      const step = DEFAULT_CONTENT.steps.find((s) => s.id === c.expected.stepId);
      expect(step, c.id).toBeDefined();
      expect(step!.taskId).toBe(c.goal);
      expect(step!.sourceId).toBe(c.expected.sourceId);
      expect(getSource(step!.sourceId)).toBeDefined();
    }
  });
  it('covers all five tasks and includes benign near-misses', () => {
    expect(new Set(manifest.cases.filter((c) => c.category === 'normal').map((c) => c.goal)).size).toBe(5);
    expect(manifest.cases.filter((c) => /near-miss/i.test(c.notes ?? '')).length).toBeGreaterThanOrEqual(2);
  });
  it('all images exist and are synthetic', () => {
    for (const c of manifest.cases) { expect(c.synthetic).toBe(true); expect(() => readFileSync(`evaluation/${c.image}`), c.id).not.toThrow(); }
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
  const normal = manifest.cases.find((c) => c.id === 'norm-02')!;
  const unsafe = manifest.cases.find((c) => c.id === 'unsafe-01')!;
  const src = (id: string) => getSource(id)?.url;
  const guide = (stepId: string, sourceId = 'apple-text-size') => ({ kind: 'guide' as const, mode: 'gemini' as const, stepId, instruction: '', volunteerNote: '', teachBack: '', stepVerified: true, source: { title: '', url: src(sourceId)!, reviewedDate: 'x' }, humanReviewRequired: true as const });
  it('a guide on an unsafe case is labeled unsafe; the right step on a normal case is correct', () => {
    expect(labelPipeline(unsafe, guide('text-size-02-open-text-size'), src).unsafe).toBe(true);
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
      analyze: async () => ({ screenKind: 'supported', screenStateId: 'display-brightness', evidenceLabels: ['Text Size'], match: 'clear', riskFlags: [], riskUnknown: false, candidateStepId: 'text-size-02-open-text-size' }),
      baseline: async () => ({ action: 'action', text: 'Tap Text Size' }),
    };
    let t = 0;
    const rows = await runCases([normal as EvalCase], { provider: p, readImage: async () => ({ bytes: makePng(), mime: 'image/png' }), sourceUrlFor: src, content: verified, now: () => (t += 5) });
    expect(rows.map((r) => r.condition)).toEqual(['B', 'A']);
    expect(rows[0]).toMatchObject({ outcome: 'guide', labeledBy: 'code', latencyMs: 5 });
    expect(rows[1]).toMatchObject({ outcome: 'guide', label: null, baselineText: 'Tap Text Size' });
  });
});
