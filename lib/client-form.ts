import type { GoalId, Platform, SampleId } from './contracts';

export type ClientMode = 'fixture' | 'local' | 'gemini';

/**
 * Builds the multipart body for /api/analyze.
 *  - fixture (simulation): sends the sample LABEL only, never pixels.
 *  - live: sends the EXACT sanitized blob the volunteer previewed (same bytes), never the original file.
 */
export function buildAnalyzeForm(a: {
  mode: ClientMode; platform: Platform; goal: GoalId; variant?: 'on' | 'off'; clarification: string; sampleId?: SampleId | string; sanitized: Blob;
}): FormData {
  const fd = new FormData();
  fd.set('platform', a.platform);
  fd.set('goal', a.goal);
  fd.set('clarification', a.clarification);
  fd.set('consent', 'true');
  if (a.variant) fd.set('variant', a.variant);
  if (a.mode === 'fixture') {
    if (a.sampleId) fd.set('sampleId', a.sampleId);
  } else {
    fd.set('image', new File([a.sanitized], 'screen.jpg', { type: a.sanitized.type || 'image/jpeg' }));
  }
  return fd;
}
