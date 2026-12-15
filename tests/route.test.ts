import { describe, expect, it } from 'vitest';
import { createRateLimiter, handleAnalyze } from '@/lib/analyze-handler';
import { readVisionConfig } from '@/lib/config';
import { DEFAULT_CONTENT, type Content } from '@/lib/retrieval';
import type { VisionProvider } from '@/lib/vision/provider';
import { makeJpeg, makeLiveRequest, makePng, makeRequest } from './helpers';

const fixture = readVisionConfig({ VISION_PROVIDER: 'fixture', ALLOW_UNVERIFIED_STEPS: 'true' });
const liveCfg = readVisionConfig({ VISION_PROVIDER: 'local', VISION_BASE_URL: 'http://127.0.0.1:9/v1', VISION_MODEL: 'm' });
const verified: Content = {
  steps: DEFAULT_CONTENT.steps.map((s) => ({ ...s, status: 'verified', osVerified: 'x', deviceVerified: 'y', verifiedDate: '2026-12-20' })),
  sources: DEFAULT_CONTENT.sources.map((s) => ({ ...s, reviewedDate: '2026-12-20' })),
};
const status = async (p: Promise<Response>) => (await p).status;

describe('fixture (sample) mode', () => {
  it('sample label only -> labeled simulation guide', async () => {
    const res = await handleAnalyze(makeRequest(), fixture);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ kind: 'guide', mode: 'fixture', stepId: 'text-size-01-open-display' });
    expect(res.headers.get('cache-control')).toBe('no-store');
  });
  it('SPOOFING: any uploaded image is rejected, even with a valid sample ID', async () => {
    expect(await status(handleAnalyze(makeRequest({ image: makePng() }), fixture))).toBe(400);
    expect(await status(handleAnalyze(makeRequest({ image: makeJpeg(), type: 'image/jpeg' }), fixture))).toBe(400);
    expect(await status(handleAnalyze(makeRequest({ image: new TextEncoder().encode('<svg/>') }), fixture))).toBe(400);
  });
  it('no sample label -> rejected', async () => {
    expect(await status(handleAnalyze(makeRequest({ fields: { sampleId: undefined } }), fixture))).toBe(400);
    expect(await status(handleAnalyze(makeRequest({ fields: { sampleId: undefined }, image: makePng() }), fixture))).toBe(400);
  });
  it('invalid fields -> 400', async () => {
    const bad: Record<string, string>[] = [
      { consent: 'false' }, { goal: 'rm -rf' }, { sampleId: 'nope' }, { clarification: 'x'.repeat(201) },
      { goal: 'flashlight' },                 // flashlight needs on/off
      { variant: 'on' },                      // variant not allowed for other goals
      { goal: 'flashlight', variant: 'maybe' },
    ];
    for (const fields of bad) expect(await status(handleAnalyze(makeRequest({ fields }), fixture)), JSON.stringify(fields)).toBe(400);
  });
  it('flashlight with variant works', async () => {
    const res = await handleAnalyze(makeRequest({ fields: { goal: 'flashlight', variant: 'on', sampleId: 'control-center-flashlight-off' } }), fixture);
    expect(await res.json()).toMatchObject({ kind: 'guide', stepId: 'flashlight-02-turn-on' });
  });
  it('rejects wrong content type, oversized Content-Length, malformed body', async () => {
    const json = new Request('http://localhost:3000/api/analyze', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } });
    expect(await status(handleAnalyze(json, fixture))).toBe(415);
    expect(await status(handleAnalyze(makeRequest({ headers: { 'content-length': String(10 * 1024 * 1024) } }), fixture))).toBe(413);
    const broken = new Request('http://localhost:3000/api/analyze', { method: 'POST', body: 'garbage', headers: { 'content-type': 'multipart/form-data; boundary=x' } });
    expect(await status(handleAnalyze(broken, fixture))).toBe(400);
  });
  it('rejects cross-origin posts and non-loopback hosts unless explicitly allowed', async () => {
    expect(await status(handleAnalyze(makeRequest({ headers: { origin: 'https://evil.example', host: 'localhost:3000' } }), fixture))).toBe(403);
    expect(await status(handleAnalyze(makeRequest({ headers: { host: 'evil.example', origin: 'http://evil.example' } }), fixture))).toBe(403);
    const pub = readVisionConfig({ VISION_PROVIDER: 'fixture', ALLOWED_HOSTS: 'demo.example.org' });
    expect(await status(handleAnalyze(makeRequest({ headers: { host: 'demo.example.org', origin: 'https://demo.example.org' } }), pub))).toBe(200);
    expect(await status(handleAnalyze(makeRequest({ headers: { host: 'other.example.org' } }), pub))).toBe(403);
  });
  it('unavailable config fails closed', async () => {
    expect(await status(handleAnalyze(makeRequest(), readVisionConfig({ VISION_PROVIDER: 'gemini' })))).toBe(503);
  });
});

describe('live mode (loopback only, same-origin only)', () => {
  const seen: Uint8Array[] = [];
  const spy: VisionProvider = {
    name: 'spy', mode: 'local',
    analyze: async (i) => {
      if (i.image) seen.push(i.image.bytes);
      return { screenKind: 'supported', screenStateId: 'settings-home', evidenceLabels: ['Display & Brightness'], match: 'clear', riskFlags: [], riskUnknown: false, platform: 'ios', candidateStepId: 'text-size-01-open-display' };
    },
  };
  const call = (req: Request, opts: Parameters<typeof handleAnalyze>[3] = { content: verified }) => handleAnalyze(req, liveCfg, spy, opts);

  it('the provider receives exactly the uploaded bytes', async () => {
    seen.length = 0;
    const png = makePng(321, 654);
    const res = await call(makeLiveRequest({ image: png }));
    expect(await res.json()).toMatchObject({ kind: 'guide', mode: 'local', stepVerified: true });
    expect(seen).toHaveLength(1);
    expect(Buffer.compare(Buffer.from(seen[0]!), Buffer.from(png))).toBe(0);
  });
  it('requires a same-origin browser request: no Origin, wrong Origin, cross-site, non-loopback Host', async () => {
    const noOrigin = makeLiveRequest(); noOrigin.headers.delete('origin');
    expect(await status(call(noOrigin))).toBe(403);
    expect(await status(call(makeLiveRequest({ headers: { origin: 'http://evil.example' } })))).toBe(403);
    expect(await status(call(makeLiveRequest({ headers: { 'sec-fetch-site': 'cross-site' } })))).toBe(403);
    expect(await status(call(makeLiveRequest({ headers: { host: 'evil.example', origin: 'http://evil.example' } })))).toBe(403);
    expect(await status(call(makeLiveRequest({ headers: { host: '192.168.1.5:3000', origin: 'http://192.168.1.5:3000' } })))).toBe(403);
  });
  it('rejects sample labels, missing image, bad images', async () => {
    expect(await status(call(makeLiveRequest({ fields: { sampleId: 'settings-home' } })))).toBe(400);
    expect(await status(call(makeLiveRequest({ image: null })))).toBe(400);
    expect(await status(call(makeLiveRequest({ image: new TextEncoder().encode('<svg/>') })))).toBe(400);
    expect(await status(call(makeLiveRequest({ image: makePng().slice(0, 25) })))).toBe(400);
    expect(await status(call(makeLiveRequest({ image: makePng(300, 600, ['acTL']) })))).toBe(400);
    const big = new Uint8Array(2 * 1024 * 1024 + 10); big.set(makePng());
    expect(await status(call(makeLiveRequest({ image: big })))).toBe(413);
  });
  it('rate limits live requests', async () => {
    const limiter = createRateLimiter(2, 60_000, () => 1000);
    const o = { content: verified, limiter };
    expect(await status(call(makeLiveRequest(), o))).toBe(200);
    expect(await status(call(makeLiveRequest(), o))).toBe(200);
    expect(await status(call(makeLiveRequest(), o))).toBe(429);
  });
  it('rate limiter window slides', () => {
    let t = 0; const lim = createRateLimiter(1, 100, () => t);
    expect(lim()).toBe(true); expect(lim()).toBe(false); t = 101; expect(lim()).toBe(true);
  });
  it('real (all-draft) content: the live model only screens the screen (no candidates) and can never yield a guide', async () => {
    seen.length = 0;
    const res = await handleAnalyze(makeLiveRequest(), liveCfg, spy);
    expect(await res.json()).toMatchObject({ kind: 'clarify', reasonCode: 'no_verified_steps' });
    expect(seen).toHaveLength(1);
    expect(JSON.stringify(seen[0])).not.toMatch(/-0\d-/); // no draft step id was ever offered to the live model
  });
  it('provider timeout/failure returns 502 error, not a guess', async () => {
    const dead: VisionProvider = { name: 'd', mode: 'local', analyze: async () => { throw new Error('down'); } };
    const res = await handleAnalyze(makeLiveRequest(), liveCfg, dead, { content: verified });
    expect(res.status).toBe(502);
  });
});
