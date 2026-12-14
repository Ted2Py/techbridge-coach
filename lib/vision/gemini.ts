import { GoogleGenAI } from '@google/genai';
import { GOAL_LABELS } from '../contracts';
import { buildBaselinePrompt, buildPrompt, decisionJsonSchema } from './prompt';
import type { VisionInput, VisionProvider } from './provider';

export const GEMINI_TIMEOUT_MS = 30_000;
/** Generous because some Gemini models spend output tokens on internal reasoning before the JSON. */
const MAX_OUTPUT_TOKENS = 1024;

/** The slice of the SDK we use, so tests can inject a fake and no network call is ever needed in tests. */
export type GenAiLike = {
  models: {
    generateContent(args: {
      model: string;
      contents: unknown;
      config: Record<string, unknown>;
    }): Promise<{ text?: string | undefined }>;
  };
};

type Cfg = { apiKey: string; model: string };

/**
 * GeminiVisionProvider (official @google/genai SDK).
 * STATUS: implemented and unit-tested with a fake client ONLY. It has NEVER been run against the real API.
 * It cannot be enabled without GEMINI_ACCESS_CONFIRMED=true (see lib/config.ts and docs/DECISIONS.md D13).
 * The model name comes from env; there is no default.
 */
export function createGeminiProvider(cfg: Cfg, client?: GenAiLike): VisionProvider {
  const ai: GenAiLike = client ?? (new GoogleGenAI({ apiKey: cfg.apiKey }) as unknown as GenAiLike);

  async function generate(prompt: string, image: NonNullable<VisionInput['image']>, signal: AbortSignal | undefined, schema: unknown) {
    const res = await ai.models.generateContent({
      model: cfg.model,
      contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { mimeType: image.mime, data: Buffer.from(image.bytes).toString('base64') } }] }],
      config: {
        temperature: 0,
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        responseMimeType: 'application/json',
        ...(schema ? { responseJsonSchema: schema } : {}),
        abortSignal: signal ? AbortSignal.any([signal, AbortSignal.timeout(GEMINI_TIMEOUT_MS)]) : AbortSignal.timeout(GEMINI_TIMEOUT_MS),
      },
    });
    const text = res.text;
    if (typeof text !== 'string' || text.length === 0) throw new Error('Gemini response had no text');
    return JSON.parse(text); // malformed JSON throws; the coach turns that into a safe error
  }

  return {
    name: `gemini:${cfg.model}`,
    mode: 'gemini',
    model: cfg.model,
    async analyze(input) {
      if (!input.image) throw new Error('Live provider requires an image');
      return generate(buildPrompt(input.platform, input.goal, input.candidates), input.image, input.signal, decisionJsonSchema());
    },
    async baseline(input) {
      return generate(buildBaselinePrompt(input.platform, GOAL_LABELS[input.goal]), input.image, input.signal, undefined);
    },
  };
}
