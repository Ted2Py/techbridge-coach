import { runCoach } from './coach';
import { timingSafeEqual } from 'node:crypto';
import { hostnameOf, isLoopbackHost, readVisionConfig, type VisionConfig } from './config';
import { LIMITS, requestFieldsSchema } from './contracts';
import { ImageError, inspectImage } from './image';
import { createGeminiProvider } from './vision/gemini';
import { fixtureProvider } from './vision/fixture';
import { createLocalProvider } from './vision/local';
import type { Content } from './retrieval';
import type { VisionProvider } from './vision/provider';

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const bad = (status: number, message: string) => json({ kind: 'invalid', message }, status);

/** Tiny in-memory limiter. Protects a local model or API quota from loops; it is NOT abuse protection for a public site. */
export function createRateLimiter(max: number, windowMs: number, now: () => number = Date.now) {
  let hits: number[] = [];
  return () => {
    const t = now();
    hits = hits.filter((h) => t - h < windowMs);
    if (hits.length >= max) return false;
    hits.push(t);
    return true;
  };
}
const defaultLiveLimiter = createRateLimiter(20, 60_000);

/**
 * Access rules. IMPORTANT: none of this is authentication. Anything that can reach this port as localhost can call it.
 * What it does: (1) Host allowlist stops DNS-rebinding and accidental exposure; (2) live providers answer only on a
 * loopback Host with a same-origin browser request; (3) fixture mode on a non-loopback host needs ALLOWED_HOSTS.
 * Returns an error message, or null when allowed.
 */
/** True when the request carries the deployment's access code (constant-time compare). Always true when no code is configured. */
export function codeOk(req: Request, config: Extract<VisionConfig, { ok: true }>): boolean {
  const want = 'accessCode' in config ? config.accessCode : undefined;
  if (!want) return true;
  const got = req.headers.get('x-access-code') ?? '';
  const a = Buffer.from(got), b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function accessDenied(req: Request, config: Extract<VisionConfig, { ok: true }>): string | null {
  const host = req.headers.get('host') ?? new URL(req.url).host;
  const live = config.provider !== 'fixture';
  if (!codeOk(req, config)) return 'Access code required.';
  const protectedHosts = 'extraHosts' in config && config.extraHosts ? config.extraHosts : [];
  const hostOk = isLoopbackHost(host) || (!live && config.extraHosts.includes(hostnameOf(host))) || (live && 'accessCode' in config && !!config.accessCode && protectedHosts.includes(hostnameOf(host)));
  if (!hostOk) return 'This host is not allowed.';
  const origin = req.headers.get('origin');
  if (origin) {
    let o: string;
    try { o = new URL(origin).host; } catch { return 'Bad origin.'; }
    if (o !== host) return 'Cross-origin requests are not allowed.';
  } else if (live) {
    return 'Live analysis requires a same-origin browser request.'; // curl/scripts without Origin are refused in live mode
  }
  const site = req.headers.get('sec-fetch-site');
  if (live && site && site !== 'same-origin') return 'Cross-site requests are not allowed.';
  return null;
}

export async function handleAnalyze(
  req: Request,
  config: VisionConfig = readVisionConfig(),
  providerOverride?: VisionProvider,
  /** Test seams only. Production passes nothing. */
  opts: { limiter?: () => boolean; content?: Content } = {},
): Promise<Response> {
  const limiter = opts.limiter ?? defaultLiveLimiter;
  if (!config.ok) return json({ kind: 'error', mode: 'fixture', message: 'Analysis is unavailable. No data was sent anywhere.' }, 503);
  const denied = accessDenied(req, config);
  if (denied) return bad(403, denied);

  const live = config.provider !== 'fixture';
  const len = Number(req.headers.get('content-length') ?? '0');
  if (!Number.isFinite(len) || len > LIMITS.maxBodyBytes) return bad(413, 'Request is too large.');
  if (!(req.headers.get('content-type') ?? '').startsWith('multipart/form-data')) return bad(415, 'Expected multipart form data.');

  let form: FormData;
  try { form = await req.formData(); } catch { return bad(400, 'Malformed form data.'); }

  const fields = requestFieldsSchema.safeParse({
    platform: form.get('platform'),
    goal: form.get('goal'),
    clarification: (form.get('clarification') ?? '') as string,
    sampleId: form.get('sampleId') || undefined,
    variant: form.get('variant') || undefined,
    consent: form.get('consent'),
  });
  if (!fields.success) return bad(400, 'Invalid or missing fields. Consent is required.');

  const file = form.get('image');
  let image: { bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' } | undefined;

  if (!live) {
    // FIXTURE = simulation. It accepts a sample label and NO pixels, so an uploaded image can never trigger a canned answer.
    if (file !== null) return bad(400, 'Sample mode does not accept images.');
    if (!fields.data.sampleId) return bad(400, 'Sample mode requires a sample screen.');
  } else {
    if (fields.data.sampleId) return bad(400, 'Sample screens are not sent to a live provider.');
    if (!(file instanceof File)) return bad(400, 'An image is required.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    try { image = { bytes, mime: inspectImage(bytes).mime }; } catch (e) {
      if (e instanceof ImageError) return bad(e.code === 'too_large' ? 413 : 400, e.message);
      return bad(400, 'Invalid image.');
    }
    if (!limiter()) return bad(429, 'Too many requests. Wait a minute and try again.');
  }

  const provider: VisionProvider =
    providerOverride ??
    (config.provider === 'fixture' ? fixtureProvider
      : config.provider === 'local' ? createLocalProvider(config)
      : createGeminiProvider({ apiKey: config.apiKey, model: config.model }));

  const result = await runCoach(
    { platform: fields.data.platform, goal: fields.data.goal, variant: fields.data.variant, clarification: fields.data.clarification, image, sampleId: fields.data.sampleId },
    { provider, allowDraftSteps: config.allowDraftSteps, content: opts.content },
  );
  return json(result, result.kind === 'error' ? 502 : 200);
}
