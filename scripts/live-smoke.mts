/**
 * ONE live inference on ONE non-personal synthetic image, to record the exact model, latency and raw outcome.
 * This checks the PROVIDER (connection, structured output, schema). It is NOT an evaluation and NOT the product path
 * (it deliberately offers the model the draft candidates, which the app itself never does for live providers).
 *
 *   npm run smoke -- --case norm-02
 *
 * Refuses unless a live provider is configured (Gemini additionally needs GEMINI_ACCESS_CONFIRMED=true).
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { readVisionConfig } from '../lib/config';
import { manifestSchema } from '../lib/evaluation';
import { getCandidates } from '../lib/retrieval';
import { modelDecisionSchema } from '../lib/contracts';
import { createGeminiProvider } from '../lib/vision/gemini';
import { createLocalProvider } from '../lib/vision/local';

function die(msg: string): never { console.error(`BLOCKED: ${msg}\nNo request was sent.`); process.exit(1); }
const i = process.argv.indexOf('--case');
const caseId = i >= 0 ? process.argv[i + 1] : 'norm-02';
const cfg = readVisionConfig();
if (!cfg.ok) die(cfg.message);
if (cfg.provider === 'fixture') die('VISION_PROVIDER=fixture. Nothing live to test.');
const c = manifestSchema.parse(JSON.parse(readFileSync('evaluation/cases.json', 'utf8'))).cases.find((x) => x.id === caseId);
if (!c || !c.synthetic) die(`case ${caseId} not found or not synthetic.`);

const provider = cfg.provider === 'gemini' ? createGeminiProvider({ apiKey: cfg.apiKey, model: cfg.model }) : createLocalProvider(cfg);
const bytes = new Uint8Array(readFileSync(`evaluation/${c.image}`));
const t0 = Date.now();
let raw: unknown = null, error: string | null = null;
try { raw = await provider.analyze({ goal: c.goal, image: { bytes, mime: 'image/png' }, candidates: getCandidates(c.goal, { allowDraft: true, variant: c.variant }) }); }
catch (e) { error = e instanceof Error ? e.message : 'error'; }
const latencyMs = Date.now() - t0;
const parsed = error ? null : modelDecisionSchema.safeParse(raw);
const out = { purpose: 'provider smoke test, NOT an evaluation', at: new Date().toISOString(), provider: provider.name, model: provider.model, caseId, latencyMs, error, schemaValid: parsed?.success ?? false, raw };
mkdirSync('evaluation/results', { recursive: true });
const file = `evaluation/results/smoke-${out.at.replace(/[:.]/g, '-')}.json`;
writeFileSync(file, JSON.stringify(out, null, 2));
console.log(JSON.stringify({ ...out, raw: undefined }, null, 2), `\nwrote ${file}`);
