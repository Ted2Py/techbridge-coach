import { runCoach } from './coach';
import { readVisionConfig, type VisionConfig } from './config';
import { LIMITS, requestFieldsSchema } from './contracts';
import { ImageError, inspectImage } from './image';
import { fixtureProvider } from './vision/fixture';
import { createLocalProvider } from './vision/local';
import type { VisionProvider } from './vision/provider';

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

const bad = (status: number, message: string) => json({ kind: 'invalid', message }, status);

/** Same-origin check: browsers send Origin on POST. Missing Origin is allowed only for non-browser callers (tests). */
function originOk(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.get('host'); } catch { return false; }
}

export async function handleAnalyze(
  req: Request,
  config: VisionConfig = readVisionConfig(),
  providerOverride?: VisionProvider,
): Promise<Response> {
  if (!originOk(req)) return bad(403, 'Cross-origin requests are not allowed.');
  if (!config.ok) return json({ kind: 'error', mode: 'live', message: 'The live provider is not configured. No data was sent anywhere.' }, 503);

  const len = Number(req.headers.get('content-length') ?? '0');
  if (!Number.isFinite(len) || len > LIMITS.maxBodyBytes) return bad(413, 'Request is too large.');
  if (!(req.headers.get('content-type') ?? '').startsWith('multipart/form-data')) return bad(415, 'Expected multipart form data.');

  let form: FormData;
  try { form = await req.formData(); } catch { return bad(400, 'Malformed form data.'); }

  const fields = requestFieldsSchema.safeParse({
    goal: form.get('goal'),
    clarification: (form.get('clarification') ?? '') as string,
    sampleId: form.get('sampleId') || undefined,
    consent: form.get('consent'),
  });
  if (!fields.success) return bad(400, 'Invalid or missing fields. Consent is required.');

  const file = form.get('image');
  if (!(file instanceof File)) return bad(400, 'An image is required.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  let info;
  try { info = inspectImage(bytes); } catch (e) {
    if (e instanceof ImageError) return bad(e.code === 'too_large' ? 413 : 400, e.message);
    return bad(400, 'Invalid image.');
  }

  // Sample mode must reject arbitrary uploads on the server, not just hide controls (spec 5).
  if (config.provider === 'fixture' && !fields.data.sampleId) {
    return bad(400, 'Sample mode only accepts the labeled sample screens.');
  }
  if (config.provider === 'local' && fields.data.sampleId) {
    return bad(400, 'Sample screens are not sent to the live provider.');
  }

  const provider = providerOverride ?? (config.provider === 'fixture' ? fixtureProvider : createLocalProvider(config));
  const result = await runCoach(
    { goal: fields.data.goal, clarification: fields.data.clarification, image: { bytes, mime: info.mime }, sampleId: fields.data.sampleId },
    { provider, allowDraftSteps: config.allowDraftSteps },
  );
  return json(result, result.kind === 'error' ? 502 : 200);
}
