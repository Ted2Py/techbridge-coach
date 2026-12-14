import { buildBaselinePrompt, buildPrompt } from './prompt';
import { GOAL_LABELS } from '../contracts';
import type { VisionInput, VisionProvider } from './provider';

export const LOCAL_TIMEOUT_MS = 30_000;
const MAX_OUTPUT_TOKENS = 400;

type Cfg = { baseUrl: string; model: string; apiKey?: string };

async function chat(cfg: Cfg, text: string, image: NonNullable<VisionInput['image']>, signal?: AbortSignal): Promise<unknown> {
  const b64 = Buffer.from(image.bytes).toString('base64');
  const sig = AbortSignal.any([AbortSignal.timeout(LOCAL_TIMEOUT_MS), ...(signal ? [signal] : [])]);
  // OpenAI-compatible chat completions with an image_url data URI. Verified only against a test double, never a real model.
  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    signal: sig,
    headers: { 'content-type': 'application/json', ...(cfg.apiKey ? { authorization: `Bearer ${cfg.apiKey}` } : {}) },
    body: JSON.stringify({
      model: cfg.model, temperature: 0, max_tokens: MAX_OUTPUT_TOKENS, response_format: { type: 'json_object' },
      messages: [{ role: 'user', content: [{ type: 'text', text }, { type: 'image_url', image_url: { url: `data:${image.mime};base64,${b64}` } }] }],
    }),
  });
  if (!res.ok) throw new Error(`Provider returned HTTP ${res.status}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== 'string') throw new Error('Provider response had no content');
  return JSON.parse(content);
}

export function createLocalProvider(cfg: Cfg): VisionProvider {
  return {
    name: `local:${cfg.model}`,
    mode: 'local',
    model: cfg.model,
    async analyze(input) {
      if (!input.image) throw new Error('Live provider requires an image');
      return chat(cfg, buildPrompt(input.platform, input.goal, input.candidates), input.image, input.signal);
    },
    async baseline(input) {
      return chat(cfg, buildBaselinePrompt(input.platform, GOAL_LABELS[input.goal]), input.image, input.signal);
    },
  };
}
