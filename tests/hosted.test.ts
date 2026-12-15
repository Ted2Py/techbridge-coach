import { describe, expect, it } from 'vitest';
import { accessDenied } from '@/lib/analyze-handler';
import { readVisionConfig } from '@/lib/config';

const base = { VISION_PROVIDER: 'gemini', GEMINI_ACCESS_CONFIRMED: 'true', GEMINI_API_KEY: 'k', GEMINI_MODEL: 'm' };
const hosted = { ...base, VERCEL: '1' };

describe('hosted live mode fails closed', () => {
  it('stays off on a hosting platform by default', () => { expect(readVisionConfig(hosted).ok).toBe(false); });
  it('needs HOSTED_LIVE, a long ACCESS_CODE and ALLOWED_HOSTS', () => {
    expect(readVisionConfig({ ...hosted, HOSTED_LIVE: 'true' }).ok).toBe(false);
    expect(readVisionConfig({ ...hosted, HOSTED_LIVE: 'true', ACCESS_CODE: 'short', ALLOWED_HOSTS: 'a.vercel.app' }).ok).toBe(false);
    expect(readVisionConfig({ ...hosted, HOSTED_LIVE: 'true', ACCESS_CODE: 'long-enough-code-1', ALLOWED_HOSTS: 'a.vercel.app' }).ok).toBe(true);
  });
  it('localhost behaviour is unchanged (no code needed)', () => {
    const c = readVisionConfig(base); expect(c.ok && 'accessCode' in c).toBe(false);
  });
});

describe('hosted access rules', () => {
  const cfg = readVisionConfig({ ...hosted, HOSTED_LIVE: 'true', ACCESS_CODE: 'long-enough-code-1', ALLOWED_HOSTS: 'a.vercel.app' });
  if (!cfg.ok) throw new Error('config');
  const req = (h: Record<string, string>) => new Request('https://a.vercel.app/api/coach', { method: 'POST', headers: { host: 'a.vercel.app', origin: 'https://a.vercel.app', 'sec-fetch-site': 'same-origin', ...h } });
  it('refuses without or with a wrong code', () => {
    expect(accessDenied(req({}), cfg)).toBe('Access code required.');
    expect(accessDenied(req({ 'x-access-code': 'wrong-wrong-wrong' }), cfg)).toBe('Access code required.');
  });
  it('allows the right code on the pinned host only', () => {
    expect(accessDenied(req({ 'x-access-code': 'long-enough-code-1' }), cfg)).toBeNull();
    expect(accessDenied(new Request('https://evil.app/', { headers: { host: 'evil.app', origin: 'https://evil.app', 'x-access-code': 'long-enough-code-1' } }), cfg)).toBe('This host is not allowed.');
  });
});
