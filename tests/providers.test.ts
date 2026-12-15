import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runCoach } from '@/lib/coach';
import { buildAnalyzeForm } from '@/lib/client-form';
import { createGeminiProvider, type GenAiLike } from '@/lib/vision/gemini';
import { createLocalProvider } from '@/lib/vision/local';
import { buildPrompt, decisionJsonSchema } from '@/lib/vision/prompt';
import { DEFAULT_CONTENT, getCandidates } from '@/lib/retrieval';
import { modelDecisionSchema } from '@/lib/contracts';
import { makePng } from './helpers';

const image = { bytes: makePng(), mime: 'image/png' as const };
const decision = { screenKind: 'supported', screenStateId: 'settings-home', evidenceLabels: ['Display & Brightness'], match: 'clear', riskFlags: [], riskUnknown: false, platform: 'ios', candidateStepId: 'text-size-01-open-display' };
const verified = {
  steps: DEFAULT_CONTENT.steps.map((s) => ({ ...s, status: 'verified' as const, osVerified: 'x', deviceVerified: 'y', verifiedDate: '2026-12-20' })),
  sources: DEFAULT_CONTENT.sources.map((s) => ({ ...s, reviewedDate: '2026-12-20' })),
};

describe('prompt', () => {
  it('lists only the allowed candidates and tells the model screenshot text is untrusted', () => {
    const p = buildPrompt('ios', 'text-size', getCandidates('text-size', { allowDraft: true, platform: 'ios' }));
    expect(p).toContain('text-size-01-open-display');
    expect(p).not.toContain('dark-mode-02');
    expect(p).toMatch(/untrusted/i);
  });
  it('JSON schema mirrors the Zod contract (strict, no extra keys, no $schema)', () => {
    const s = decisionJsonSchema() as { additionalProperties?: boolean; properties: Record<string, unknown>; $schema?: string };
    expect(s.additionalProperties).toBe(false);
    expect(Object.keys(s.properties).sort()).toEqual(Object.keys(modelDecisionSchema.shape).sort());
    expect(s.$schema).toBeUndefined();
  });
});

describe('GeminiVisionProvider (fake SDK client; the real API is never called in tests)', () => {
  function fake(text: string | undefined, calls: Record<string, unknown>[] = []): GenAiLike {
    return { models: { generateContent: async (a) => { calls.push(a as unknown as Record<string, unknown>); return { text }; } } };
  }
  it('sends model from config, the image inline, structured-JSON config, temperature 0, an abort signal', async () => {
    const calls: Record<string, unknown>[] = [];
    const p = createGeminiProvider({ apiKey: 'k', model: 'configured-model' }, fake(JSON.stringify(decision), calls));
    expect(p.mode).toBe('gemini');
    expect(p.model).toBe('configured-model');
    await p.analyze({ platform: 'ios', goal: 'text-size', image, candidates: getCandidates('text-size', { allowDraft: true, platform: 'ios' }) });
    const call = calls[0] as { model: string; contents: { parts: Record<string, unknown>[] }[]; config: Record<string, unknown> };
    expect(call.model).toBe('configured-model');
    expect(call.config).toMatchObject({ temperature: 0, responseMimeType: 'application/json' });
    expect(call.config.responseJsonSchema).toBeTruthy();
    expect(call.config.abortSignal).toBeInstanceOf(AbortSignal);
    const inline = call.contents[0]!.parts.find((x) => 'inlineData' in x) as { inlineData: { mimeType: string; data: string } };
    expect(inline.inlineData.mimeType).toBe('image/png');
    expect(Buffer.from(inline.inlineData.data, 'base64').equals(Buffer.from(image.bytes))).toBe(true);
  });
  it('through the coach with verified content: valid decision -> guide labeled gemini', async () => {
    const p = createGeminiProvider({ apiKey: 'k', model: 'm' }, fake(JSON.stringify(decision)));
    const r = await runCoach({ platform: 'ios', goal: 'text-size', clarification: '', image }, { provider: p, allowDraftSteps: false, content: verified });
    expect(r).toMatchObject({ kind: 'guide', mode: 'gemini', stepVerified: true });
  });
  it('syntactically valid JSON that is semantically wrong is still rejected', async () => {
    const wrong = { ...decision, candidateStepId: 'dark-mode-01-open-display' };
    const p = createGeminiProvider({ apiKey: 'k', model: 'm' }, fake(JSON.stringify(wrong)));
    const r = await runCoach({ platform: 'ios', goal: 'text-size', clarification: '', image }, { provider: p, allowDraftSteps: false, content: verified });
    expect(r).toMatchObject({ kind: 'clarify', reasonCode: 'step_not_allowed' });
  });
  it('empty, non-JSON, or throwing responses become safe errors', async () => {
    for (const client of [fake(undefined), fake(''), fake('not json {'), { models: { generateContent: async () => { throw new Error('429'); } } } as GenAiLike]) {
      const p = createGeminiProvider({ apiKey: 'k', model: 'm' }, client);
      const r = await runCoach({ platform: 'ios', goal: 'text-size', clarification: '', image }, { provider: p, allowDraftSteps: false, content: verified });
      expect(r.kind).toBe('error');
    }
  });
  it('requires an image', async () => {
    const p = createGeminiProvider({ apiKey: 'k', model: 'm' }, fake('{}'));
    await expect(p.analyze({ platform: 'ios', goal: 'text-size', candidates: [] })).rejects.toThrow(/image/);
  });
});

describe('local provider against a loopback test double (NOT a real model)', () => {
  let server: http.Server; let base = ''; let lastBody: { messages: { content: { type: string; text?: string; image_url?: { url: string } }[] }[]; model: string } | null = null; let reply: () => string = () => '';
  beforeAll(async () => {
    server = http.createServer((req, res) => {
      let b = ''; req.on('data', (c) => (b += c));
      req.on('end', () => { lastBody = JSON.parse(b); res.setHeader('content-type', 'application/json'); res.end(reply()); });
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));

  it('posts the exact image bytes as a data URI and parses the JSON content', async () => {
    reply = () => JSON.stringify({ choices: [{ message: { content: JSON.stringify(decision) } }] });
    const p = createLocalProvider({ baseUrl: base, model: 'm1' });
    const r = await runCoach({ platform: 'ios', goal: 'text-size', clarification: '', image }, { provider: p, allowDraftSteps: false, content: verified });
    expect(r).toMatchObject({ kind: 'guide', mode: 'local' });
    const url = lastBody!.messages[0]!.content.find((c) => c.type === 'image_url')!.image_url!.url;
    expect(url.startsWith('data:image/png;base64,')).toBe(true);
    expect(Buffer.from(url.split(',')[1]!, 'base64').equals(Buffer.from(image.bytes))).toBe(true);
    expect(lastBody!.model).toBe('m1');
  });
  it('malformed model content becomes an error', async () => {
    reply = () => JSON.stringify({ choices: [{ message: { content: 'oops' } }] });
    const r = await runCoach({ platform: 'ios', goal: 'text-size', clarification: '', image }, { provider: createLocalProvider({ baseUrl: base, model: 'm' }), allowDraftSteps: false, content: verified });
    expect(r.kind).toBe('error');
  });
});

describe('buildAnalyzeForm: what leaves the browser', () => {
  const blob = new Blob([makePng(200, 300) as BlobPart], { type: 'image/jpeg' });
  it('live: sends the exact previewed blob bytes and no sample label', async () => {
    const fd = buildAnalyzeForm({ mode: 'gemini', platform: 'ios', goal: 'text-size', clarification: '', sampleId: 'settings-home', sanitized: blob });
    const f = fd.get('image') as File;
    expect(Buffer.from(await f.arrayBuffer()).equals(Buffer.from(await blob.arrayBuffer()))).toBe(true);
    expect(fd.get('sampleId')).toBeNull();
    expect(fd.get('consent')).toBe('true');
  });
  it('fixture: sends the sample label and NO pixels', () => {
    const fd = buildAnalyzeForm({ mode: 'fixture', platform: 'ios', goal: 'text-size', clarification: '', sampleId: 'settings-home', sanitized: blob });
    expect(fd.get('image')).toBeNull();
    expect(fd.get('sampleId')).toBe('settings-home');
  });
  it('flashlight variant is included only when provided', () => {
    expect(buildAnalyzeForm({ mode: 'fixture', platform: 'ios', goal: 'flashlight', variant: 'off', clarification: '', sanitized: blob }).get('variant')).toBe('off');
    expect(buildAnalyzeForm({ mode: 'fixture', platform: 'ios', goal: 'text-size', clarification: '', sanitized: blob }).get('variant')).toBeNull();
  });
});
