export type ProviderKind = 'fixture' | 'local';

export type VisionConfig =
  | { ok: true; provider: 'fixture'; allowDraftSteps: boolean }
  | { ok: true; provider: 'local'; baseUrl: string; model: string; apiKey?: string; allowDraftSteps: false }
  | { ok: false; message: string };

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Reads server-side env only. Live mode fails closed: loopback endpoint required, model required,
 * draft (unverified) steps never allowed. 'approved-api' is intentionally NOT implemented in Gate A.
 */
export function readVisionConfig(env: Record<string, string | undefined> = process.env): VisionConfig {
  const provider = env.VISION_PROVIDER ?? 'fixture';
  if (provider === 'fixture') {
    return { ok: true, provider: 'fixture', allowDraftSteps: env.ALLOW_UNVERIFIED_STEPS === 'true' };
  }
  if (provider === 'local') {
    const model = env.VISION_MODEL?.trim();
    if (!model) return { ok: false, message: 'VISION_MODEL is not set.' };
    let url: URL;
    try { url = new URL(env.VISION_BASE_URL ?? ''); } catch { return { ok: false, message: 'VISION_BASE_URL is invalid.' }; }
    if (!LOOPBACK.has(url.hostname) || url.protocol !== 'http:') {
      return { ok: false, message: 'Local provider must use an http loopback address. Remote endpoints require explicit approval.' };
    }
    return { ok: true, provider: 'local', baseUrl: url.toString().replace(/\/$/, ''), model, apiKey: env.VISION_API_KEY || undefined, allowDraftSteps: false };
  }
  return { ok: false, message: `VISION_PROVIDER "${provider}" is not available in this build.` };
}
