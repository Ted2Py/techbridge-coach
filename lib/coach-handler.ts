import { runAdaptive } from './adaptive';
import { accessDenied, createRateLimiter } from './analyze-handler';
import { readVisionConfig, type VisionConfig } from './config';
import { coachRequestSchema, LIMITS } from './contracts';
import { ImageError, inspectImage } from './image';
import type { Content } from './retrieval';
import { createGeminiProvider } from './vision/gemini';
import { fixtureProvider } from './vision/fixture';
import { createLocalProvider } from './vision/local';
import type { VisionProvider } from './vision/provider';

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const bad = (status: number, message: string) => json({ kind: 'invalid', message }, status);
const limiter = createRateLimiter(30, 60_000);

/** POST /api/coach: a question (free text), an optional previewed screenshot, and the session's completed steps. Same access rules as /api/analyze. */
export async function handleCoach(
  req: Request,
  config: VisionConfig = readVisionConfig(),
  providerOverride?: VisionProvider,
  opts: { limiter?: () => boolean; content?: Content } = {},
): Promise<Response> {
  if (!config.ok) return json({ kind: 'error', mode: 'fixture', message: 'Coaching is unavailable. No data was sent anywhere.' }, 503);
  const denied = accessDenied(req, config);
  if (denied) return bad(403, denied);
  const live = config.provider !== 'fixture';
  const len = Number(req.headers.get('content-length') ?? '0');
  if (!Number.isFinite(len) || len > LIMITS.maxBodyBytes) return bad(413, 'Request is too large.');
  if (!(req.headers.get('content-type') ?? '').startsWith('multipart/form-data')) return bad(415, 'Expected multipart form data.');
  let form: FormData;
  try { form = await req.formData(); } catch { return bad(400, 'Malformed form data.'); }

  let history: unknown = [];
  try { history = JSON.parse((form.get('history') as string) || '[]'); } catch { return bad(400, 'Bad history.'); }
  let context: unknown = [];
  try { context = JSON.parse((form.get('context') as string) || '[]'); } catch { return bad(400, 'Bad context.'); }
  const fields = coachRequestSchema.safeParse({
    platform: form.get('platform') || 'auto', question: form.get('question') ?? '', goal: form.get('goal') || undefined, history, context, sampleId: form.get('sampleId') || undefined, consent: form.get('consent'),
  });
  if (!fields.success) return bad(400, 'Invalid or missing fields. Type a question to continue.');

  const file = form.get('image');
  let image: { bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' } | undefined;
  if (!live) {
    if (file !== null) return bad(400, 'Sample mode does not accept images.');
    if (!fields.data.sampleId) return bad(400, 'Sample mode needs a sample screen.');
  } else {
    if (fields.data.sampleId) return bad(400, 'Sample screens are not sent to a live provider.');
    if (file !== null) {
      if (!(file instanceof File)) return bad(400, 'Bad image.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      try { image = { bytes, mime: inspectImage(bytes).mime }; } catch (e) {
        if (e instanceof ImageError) return bad(e.code === 'too_large' ? 413 : 400, e.message);
        return bad(400, 'Invalid image.');
      }
    }
    if (!(opts.limiter ?? limiter)()) return bad(429, 'Too many requests. Wait a minute and try again.');
  }

  const provider: VisionProvider = providerOverride ??
    (config.provider === 'fixture' ? fixtureProvider : config.provider === 'local' ? createLocalProvider(config) : createGeminiProvider({ apiKey: config.apiKey, model: config.model }));
  const result = await runAdaptive(
    { platform: fields.data.platform, question: fields.data.question, goal: fields.data.goal || fields.data.question, history: fields.data.history, context: fields.data.context, image, sampleId: fields.data.sampleId },
    { provider, allowDraftSteps: config.allowDraftSteps, content: opts.content },
  );
  // Diagnostics: decision level and reason CODES only. Never the screenshot, the question, or anything the model wrote.
  const sig = 'signals' in result ? result.signals : undefined;
  if (sig && sig.length) console.info('[safety]', JSON.stringify({ kind: result.kind, codes: sig }));
  return json(result, result.kind === 'error' ? 502 : 200);
}
