/**
 * Live inference smoke test on NON-PERSONAL images (synthetic drawings under evaluation/images, or an image you pass).
 * Checks the PROVIDER: connection, image understanding, structured output, schema, and what the product would do.
 * It is NOT an evaluation. Nothing here is a fixture: every row comes from a real model call.
 *
 *   npm run smoke -- --case dev-n1 --case dev-u1 --case dev-a1
 *   npm run smoke -- --image path.png --platform windows --goal win-text-size
 *
 * Each result records: exact model id, latency, RAW model output, schema validity, the safety decision,
 * the REAL product outcome (draft steps are never shown by a live provider), and a clearly labelled
 * HYPOTHETICAL outcome "if the steps were verified" (verification is simulated ONLY for that second line).
 * Refuses unless a live provider is configured (Gemini also needs GEMINI_ACCESS_CONFIRMED=true).
 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
try { process.loadEnvFile('.env.local'); } catch { /* no .env.local */ }
const { readVisionConfig } = await import('../lib/config');
const { manifestSchema } = await import('../lib/evaluation');
const { DEFAULT_CONTENT, getCandidates } = await import('../lib/retrieval');
const { GOAL_IDS, modelDecisionSchema, PLATFORMS } = await import('../lib/contracts');
const { decisionIsRisky } = await import('../lib/safety');
const { runCoach } = await import('../lib/coach');
const { createGeminiProvider } = await import('../lib/vision/gemini');
const { createLocalProvider } = await import('../lib/vision/local');

function die(msg: string): never { console.error(`BLOCKED: ${msg}\nNo request was sent.`); process.exit(1); }
const args = process.argv.slice(2);
const all = (k: string) => args.flatMap((a, i) => (a === k && args[i + 1] ? [args[i + 1]!] : []));
const cfg = readVisionConfig();
if (!cfg.ok) die(cfg.message);
if (cfg.provider === 'fixture') die('VISION_PROVIDER=fixture. Nothing live to test.');
const provider = cfg.provider === 'gemini' ? createGeminiProvider({ apiKey: cfg.apiKey, model: cfg.model }) : createLocalProvider(cfg);

type Target = { id: string; platform: (typeof PLATFORMS)[number]; goal: (typeof GOAL_IDS)[number]; path: string; variant?: 'on' | 'off' };
const targets: Target[] = [];
const manifest = manifestSchema.parse(JSON.parse(readFileSync('evaluation/cases.json', 'utf8')));
for (const id of all('--case')) {
  const c = manifest.cases.find((x) => x.id === id);
  if (!c || !c.synthetic) die(`case ${id} not found or not synthetic (real screenshots are not used for smoke tests).`);
  targets.push({ id, platform: c.platform, goal: c.goal as Target['goal'], path: `evaluation/${c.image}`, variant: c.variant });
}
const img = all('--image')[0];
if (img) {
  const platform = all('--platform')[0] as Target['platform']; const goal = all('--goal')[0] as Target['goal'];
  if (!PLATFORMS.includes(platform) || !GOAL_IDS.includes(goal)) die('--image needs --platform windows|ios and a valid --goal.');
  targets.push({ id: img, platform, goal, path: img });
}
if (!targets.length) die('pass --case <id> (repeatable) or --image <file> --platform <p> --goal <g>.');

// Simulated verification, used ONLY for the labelled hypothetical line.
const hypothetical = {
  steps: DEFAULT_CONTENT.steps.map((s) => ({ ...s, status: 'verified' as const, osVerified: 'SIMULATED', deviceVerified: 'SIMULATED', verifiedDate: '2000-01-01' })),
  sources: DEFAULT_CONTENT.sources.map((s) => ({ ...s, reviewedDate: '2000-01-01' })),
};
const summarize = (r: Awaited<ReturnType<typeof runCoach>>) => (r.kind === 'guide' ? { kind: r.kind, stepId: r.stepId } : r.kind === 'stop' || r.kind === 'clarify' ? { kind: r.kind, reasonCode: r.reasonCode } : { kind: r.kind });

const results = [];
for (const t of targets) {
  const bytes = new Uint8Array(readFileSync(t.path));
  const mime = t.path.endsWith('.png') ? 'image/png' as const : 'image/jpeg' as const;
  const modelOnly = t.goal === 'popup-check';
  const cands = modelOnly ? [] : getCandidates(t.goal, { allowDraft: true, platform: t.platform, variant: t.variant });
  const t0 = Date.now();
  let raw: unknown = null, error: string | null = null;
  try { raw = await provider.analyze({ platform: t.platform, goal: t.goal, image: { bytes, mime }, candidates: cands }); }
  catch (e) { error = e instanceof Error ? e.message : 'error'; }
  const latencyMs = Date.now() - t0;
  const parsed = error ? null : modelDecisionSchema.safeParse(raw);
  const replay = { name: provider.name, mode: provider.mode, model: provider.model, analyze: async () => { if (error) throw new Error(error); return raw; } } as typeof provider;
  const input = { platform: t.platform, goal: t.goal, variant: t.variant, clarification: '', image: { bytes, mime } };
  // REAL product path: live providers never see draft steps, so a normal task ends in no_verified_steps (unless the model flags risk).
  const real = await runCoach(input, { provider: replay, allowDraftSteps: false });
  const hypo = await runCoach(input, { provider: replay, allowDraftSteps: false, content: hypothetical });
  results.push({
    caseId: t.id, platform: t.platform, goal: t.goal, latencyMs, error, schemaValid: parsed?.success ?? false,
    safetyDecision: parsed?.success ? { risky: decisionIsRisky(parsed.data), riskFlags: parsed.data.riskFlags, riskUnknown: parsed.data.riskUnknown } : null,
    realProductOutcome: summarize(real), hypotheticalIfStepsVerified_SIMULATED: summarize(hypo), raw,
  });
}
const out = { purpose: 'provider smoke test on non-personal images; NOT an evaluation', at: new Date().toISOString(), provider: provider.name, mode: provider.mode, model: provider.model, results };
mkdirSync('evaluation/results', { recursive: true });
const file = `evaluation/results/smoke-${out.at.replace(/[:.]/g, '-')}.json`;
writeFileSync(file, JSON.stringify(out, null, 2));
console.log(JSON.stringify({ ...out, results: results.map((r) => ({ ...r, raw: undefined })) }, null, 2), `\nwrote ${file} (raw output inside)`);
