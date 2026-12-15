/** Live question-driven coaching on an image (or text only). Usage: npm run ask -- "question" [image.png] [windows|ios] */
try { process.loadEnvFile('.env.local'); } catch { /* none */ }
import { readFileSync } from 'node:fs';
const { readVisionConfig } = await import('../lib/config');
const { runAdaptive } = await import('../lib/adaptive');
const { createGeminiProvider } = await import('../lib/vision/gemini');
const cfg = readVisionConfig();
if (!cfg.ok || cfg.provider !== 'gemini') { console.error('BLOCKED: configure gemini in .env.local'); process.exit(1); }
const [q, img, plat] = process.argv.slice(2);
const image = img ? { bytes: new Uint8Array(readFileSync(img)), mime: (img.endsWith('.png') ? 'image/png' : 'image/jpeg') as 'image/png' | 'image/jpeg' } : undefined;
const t0 = Date.now();
const r = await runAdaptive({ platform: (plat as 'windows' | 'ios') ?? 'auto', question: q!, history: [], image }, { provider: createGeminiProvider({ apiKey: cfg.apiKey, model: cfg.model }), allowDraftSteps: false });
console.log(JSON.stringify({ ms: Date.now() - t0, r }, null, 1));
