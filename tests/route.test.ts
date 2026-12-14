import { describe, expect, it } from 'vitest';
import { handleAnalyze } from '@/lib/analyze-handler';
import { readVisionConfig } from '@/lib/config';
import { makeJpeg, makePng, makeRequest } from './helpers';

const fixture = readVisionConfig({ VISION_PROVIDER: 'fixture', ALLOW_UNVERIFIED_STEPS: 'true' });

describe('POST /api/analyze handler (fixture mode)', () => {
  it('happy path returns a labeled fixture guide', async () => {
    const res = await handleAnalyze(makeRequest({}), fixture);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ kind: 'guide', mode: 'fixture', stepId: 'text-size-01-open-display' });
    expect(res.headers.get('cache-control')).toBe('no-store');
  });
  it('accepts JPEG', async () => {
    expect((await handleAnalyze(makeRequest({ image: makeJpeg(), type: 'image/jpeg' }), fixture)).status).toBe(200);
  });
  it('rejects arbitrary uploads (no sampleId) on the server in sample mode', async () => {
    const res = await handleAnalyze(makeRequest({ fields: { sampleId: '' } }), fixture);
    expect(res.status).toBe(400);
  });
  it('rejects missing consent, bad goal, unknown sample, long clarification', async () => {
    for (const fields of <Record<string, string>[]>[{ consent: 'false' }, { goal: 'rm -rf' }, { sampleId: 'nope' }, { clarification: 'x'.repeat(201) }]) {
      expect((await handleAnalyze(makeRequest({ fields }), fixture)).status).toBe(400);
    }
  });
  it('rejects missing image, SVG disguised as PNG, oversize, corrupt, wrong content type', async () => {
    expect((await handleAnalyze(makeRequest({ image: null }), fixture)).status).toBe(400);
    expect((await handleAnalyze(makeRequest({ image: new TextEncoder().encode('<svg/>') }), fixture)).status).toBe(400);
    expect((await handleAnalyze(makeRequest({ image: makePng().slice(0, 25) }), fixture)).status).toBe(400);
    const big = new Uint8Array(2 * 1024 * 1024 + 10); big.set(makePng());
    expect((await handleAnalyze(makeRequest({ image: big }), fixture)).status).toBe(413);
    const json = new Request('http://localhost/api/analyze', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } });
    expect((await handleAnalyze(json, fixture)).status).toBe(415);
  });
  it('rejects oversized Content-Length before reading the body', async () => {
    const res = await handleAnalyze(makeRequest({ headers: { 'content-length': String(10 * 1024 * 1024) } }), fixture);
    expect(res.status).toBe(413);
  });
  it('rejects cross-origin posts', async () => {
    const res = await handleAnalyze(makeRequest({ headers: { origin: 'https://evil.example', host: 'localhost' } }), fixture);
    expect(res.status).toBe(403);
  });
  it('misconfigured live provider fails closed with no network call', async () => {
    const bad = readVisionConfig({ VISION_PROVIDER: 'local', VISION_BASE_URL: 'http://example.com/v1', VISION_MODEL: 'm' });
    const res = await handleAnalyze(makeRequest({}), bad);
    expect(res.status).toBe(503);
  });
  it('live mode refuses sample ids', async () => {
    const liveCfg = readVisionConfig({ VISION_PROVIDER: 'local', VISION_BASE_URL: 'http://127.0.0.1:9/v1', VISION_MODEL: 'm' });
    expect((await handleAnalyze(makeRequest({}), liveCfg)).status).toBe(400);
  });
});
