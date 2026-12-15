export type VisionConfig =
  | { ok: true; provider: 'fixture'; allowDraftSteps: boolean; extraHosts: string[] }
  | { ok: true; provider: 'local'; baseUrl: string; model: string; apiKey?: string; allowDraftSteps: false }
  | { ok: true; provider: 'gemini'; apiKey: string; model: string; allowDraftSteps: false; /** Only on a hosted deployment: every request must carry this code. */ accessCode?: string; extraHosts?: string[] }
  | { ok: false; message: string };

export type LiveConfig = Extract<VisionConfig, { provider: 'local' | 'gemini' }>;

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Environment variables that hosting platforms set. Live providers must never run there (private/local only). */
const HOSTED_MARKERS = ['VERCEL', 'NETLIFY', 'RENDER', 'FLY_APP_NAME', 'RAILWAY_ENVIRONMENT', 'K_SERVICE', 'AWS_LAMBDA_FUNCTION_NAME', 'CF_PAGES', 'WEBSITE_SITE_NAME'];
export const isHostedPlatform = (env: Record<string, string | undefined>) => HOSTED_MARKERS.some((k) => !!env[k]);

/** Hostname without port; handles [::1]:3000. */
export function hostnameOf(hostHeader: string | null | undefined): string {
  if (!hostHeader) return '';
  const h = hostHeader.trim().toLowerCase();
  if (h.startsWith('[')) return h.slice(0, h.indexOf(']') + 1);
  return h.split(':')[0] ?? '';
}
export const isLoopbackHost = (hostHeader: string | null | undefined) => LOOPBACK.has(hostnameOf(hostHeader));

/**
 * Reads server-side env only. Live modes fail closed:
 *  - never on a hosting platform, never with draft steps;
 *  - local: http loopback endpoint + model required;
 *  - gemini: API key + model + an explicit GEMINI_ACCESS_CONFIRMED=true (the student's statement that age eligibility,
 *    terms and privacy were checked). There is NO default model name: pick one from Google's current docs.
 */
export function readVisionConfig(env: Record<string, string | undefined> = process.env): VisionConfig {
  const provider = env.VISION_PROVIDER ?? 'fixture';
  if (provider === 'fixture') {
    const extraHosts = (env.ALLOWED_HOSTS ?? '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
    return { ok: true, provider: 'fixture', allowDraftSteps: env.ALLOW_UNVERIFIED_STEPS === 'true', extraHosts };
  }
  // Hosted live mode is OFF unless explicitly enabled AND protected by an access code (>= 12 chars) AND pinned to named hosts.
  const hosted = isHostedPlatform(env);
  const hostedLive = hosted && provider === 'gemini' && env.HOSTED_LIVE === 'true';
  const accessCode = env.ACCESS_CODE?.trim();
  const extraHosts = (env.ALLOWED_HOSTS ?? '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
  if (hosted && !hostedLive) return { ok: false, message: 'Live providers are disabled on hosting platforms unless HOSTED_LIVE=true with an ACCESS_CODE. Run locally.' };
  if (hostedLive && (!accessCode || accessCode.length < 12 || extraHosts.length === 0)) return { ok: false, message: 'Hosted live mode needs ACCESS_CODE (12+ characters) and ALLOWED_HOSTS.' };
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
  if (provider === 'gemini') {
    if (env.GEMINI_ACCESS_CONFIRMED !== 'true') {
      return { ok: false, message: 'Gemini is blocked until access, age eligibility, terms and privacy are confirmed (GEMINI_ACCESS_CONFIRMED=true).' };
    }
    const apiKey = env.GEMINI_API_KEY?.trim();
    const model = env.GEMINI_MODEL?.trim();
    if (!apiKey) return { ok: false, message: 'GEMINI_API_KEY is not set.' };
    if (!model) return { ok: false, message: 'GEMINI_MODEL is not set.' };
    return { ok: true, provider: 'gemini', apiKey, model, allowDraftSteps: false, ...(hostedLive ? { accessCode, extraHosts } : {}) };
  }
  return { ok: false, message: `VISION_PROVIDER "${provider}" is not available in this build.` };
}
