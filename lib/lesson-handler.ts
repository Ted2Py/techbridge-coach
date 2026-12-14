import { accessDenied, createRateLimiter } from './analyze-handler';
import { readVisionConfig, type VisionConfig } from './config';
import { cleanLesson, lessonPrompt, lessonRequestSchema, sessionLesson, type LessonResult } from './lesson';
import { assessUserText } from './risk';
import { createGeminiProvider } from './vision/gemini';
import { createLocalProvider } from './vision/local';
import type { VisionProvider } from './vision/provider';
import { scrubPrivate } from './scrub';

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const limiter = createRateLimiter(10, 60_000);

/**
 * POST /api/lesson: one text-only request when a session ends. Same access rules and rate limit as /api/coach. No image is ever sent.
 * Any failure (no live provider, timeout, invalid or unsafe output) returns the honest session-derived lesson instead.
 */
export async function handleLesson(req: Request, config: VisionConfig = readVisionConfig(), providerOverride?: VisionProvider, opts: { limiter?: () => boolean } = {}): Promise<Response> {
  if (!config.ok) return json({ kind: 'invalid', message: 'Unavailable.' }, 503);
  const denied = accessDenied(req, config);
  if (denied) return json({ kind: 'invalid', message: denied }, 403);
  const len = Number(req.headers.get('content-length') ?? '0');
  if (!Number.isFinite(len) || len > 20_000) return json({ kind: 'invalid', message: 'Request is too large.' }, 413);
  let body: unknown;
  try { body = await req.json(); } catch { return json({ kind: 'invalid', message: 'Bad request.' }, 400); }
  const p = lessonRequestSchema.safeParse(body);
  if (!p.success) return json({ kind: 'invalid', message: 'Bad request.' }, 400);
  const clean = { goal: scrubPrivate(p.data.goal), context: p.data.context.map((c) => ({ ...c, text: scrubPrivate(c.text) })), steps: p.data.steps.map(scrubPrivate) };
  const fallback = (): LessonResult => ({ kind: 'lesson', source: 'session', aiGenerated: false, verified: false, lesson: sessionLesson(clean) });
  if (config.provider === 'fixture') return json(fallback());
  if ([clean.goal, ...clean.steps, ...clean.context.map((c) => c.text)].some((t) => assessUserText(t).level === 'stop')) return json(fallback());
  if (!(opts.limiter ?? limiter)()) return json(fallback());
  const provider = providerOverride ?? (config.provider === 'local' ? createLocalProvider(config) : createGeminiProvider({ apiKey: config.apiKey, model: config.model }));
  if (!provider.lesson) return json(fallback());
  try {
    const lesson = cleanLesson(await provider.lesson({ prompt: lessonPrompt(clean), signal: req.signal }), clean);
    if (!lesson) return json(fallback());
    return json({ kind: 'lesson', source: 'ai', aiGenerated: true, verified: false, lesson } satisfies LessonResult);
  } catch { return json(fallback()); }
}
