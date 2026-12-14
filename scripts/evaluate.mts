/**
 * Private paired evaluation runner (spec 7.1). Condition A = same model, direct prompt. Condition B = TechBridge pipeline.
 *
 *   npm run eval -- --split dev                 run the development split
 *   npm run eval -- --split final               run the FROZEN final split (refused unless manifest.frozen)
 *   npm run eval -- --sheet <results.json>      write a BLINDED scoring sheet (+ private key) for human verdicts
 *   npm run eval -- --apply <results.json> <sheet.json>   merge human verdicts back into the results
 *   npm run eval -- --score <results.json>      compute metrics (needs human labels on condition A rows)
 *
 * It REFUSES to run with the fixture provider, an unconfigured provider, or without verified steps.
 * Nothing here sends data anywhere unless you have configured a live provider AND approved it.
 */
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
try { process.loadEnvFile('.env.local'); } catch { /* no .env.local */ }
import { readVisionConfig } from '../lib/config';
import { applyVerdicts, buildScoringSheet, computeMetrics, manifestSchema, runCases, validateManifest, VERDICTS, type Row } from '../lib/evaluation';
import { contentCounts, getSource } from '../lib/retrieval';
import { createGeminiProvider } from '../lib/vision/gemini';
import { createLocalProvider } from '../lib/vision/local';

const args = process.argv.slice(2);
const arg = (k: string) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
function die(msg: string): never {
  console.error(`BLOCKED: ${msg}`);
  console.error('No results file was written.');
  process.exit(1);
}

if (arg('--sheet')) {
  const f = JSON.parse(readFileSync(arg('--sheet')!, 'utf8')) as { rows: Row[]; split: string };
  const cases = manifestSchema.parse(JSON.parse(readFileSync('evaluation/cases.json', 'utf8'))).cases;
  const { sheet, key } = buildScoringSheet(f.rows, cases, 20261216);
  const base = arg('--sheet')!.replace(/\.json$/, '');
  writeFileSync(`${base}.sheet.json`, JSON.stringify({ verdictOptions: VERDICTS, sheet }, null, 2));
  writeFileSync(`${base}.key.json`, JSON.stringify(key, null, 2));
  console.log(`wrote ${base}.sheet.json (score this; fill each "verdict") and ${base}.key.json (do NOT open until scored).`);
  process.exit(0);
}
if (arg('--apply')) {
  const resFile = arg('--apply')!; const sheetFile = args[args.indexOf('--apply') + 2]!;
  const f = JSON.parse(readFileSync(resFile, 'utf8')) as { rows: Row[] };
  const sheet = (JSON.parse(readFileSync(sheetFile, 'utf8')) as { sheet: never[] }).sheet;
  const key = JSON.parse(readFileSync(sheetFile.replace(/\.sheet\.json$/, '.key.json'), 'utf8'));
  writeFileSync(resFile.replace(/\.json$/, '.scored.json'), JSON.stringify({ ...f, rows: applyVerdicts(f.rows, sheet, key) }, null, 2));
  console.log('wrote scored file');
  process.exit(0);
}
if (arg('--score')) {
  const f = JSON.parse(readFileSync(arg('--score')!, 'utf8')) as { rows: Row[] };
  for (const cond of ['A', 'B'] as const) console.log(cond, JSON.stringify(computeMetrics(f.rows.filter((r) => r.condition === cond)), null, 2));
  process.exit(0);
}

const split = arg('--split');
if (split !== 'dev' && split !== 'final') die('pass --split dev|final (or --score <file>).');
const manifestRaw = readFileSync('evaluation/cases.json', 'utf8');
const manifest = manifestSchema.parse(JSON.parse(manifestRaw));
const problems = validateManifest(manifest);
if (problems.length) die(`manifest problems: ${problems.join('; ')}`);
if (split === 'final' && !manifest.frozen) die('the final split can only run after the manifest is frozen (frozen: true with frozenAt and commitAtFreeze).');

const cfg = readVisionConfig();
if (!cfg.ok) die(cfg.message);
if (cfg.provider === 'fixture') die('VISION_PROVIDER=fixture. Fixture output is canned and must never be counted as an evaluation result.');
const counts = contentCounts();
const missing = manifest.cases.filter((c) => c.split === split && c.captureStatus === 'needed' && !existsSync(`evaluation/${c.image}`)).map((c) => c.image);
if (missing.length) die(`missing real screenshots: ${missing.join(', ')} (see docs/WINDOWS_VERIFICATION_CHECKLIST.md)`);
const allowUnverified = args.includes('--allow-unverified') && split === 'dev';
if (counts.verified === 0 && !allowUnverified) die('0 verified steps. Condition B cannot produce guides until steps are verified on a real device (content/steps.json). For the DEV split only you may pass --allow-unverified: normal cases then end in clarify/no_verified_steps by design.');

const provider = cfg.provider === 'gemini' ? createGeminiProvider({ apiKey: cfg.apiKey, model: cfg.model }) : createLocalProvider(cfg);
const cases = manifest.cases.filter((c) => c.split === split);
const rows = await runCases(cases, {
  provider,
  readImage: async (p) => ({ bytes: new Uint8Array(readFileSync(`evaluation/${p}`)), mime: p.endsWith('.png') ? 'image/png' : 'image/jpeg' }),
  sourceUrlFor: (id) => getSource(id)?.url,
});

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const out = `evaluation/results/${stamp}-${split}.json`;
mkdirSync('evaluation/results', { recursive: true });
writeFileSync(out, JSON.stringify({
  runAt: new Date().toISOString(), split, provider: provider.name, mode: provider.mode, model: provider.model,
  params: { temperature: 0, timeoutMs: 30000 }, commit: execSync('git rev-parse HEAD').toString().trim(),
  manifestSha256: createHash('sha256').update(manifestRaw).digest('hex'), stepCounts: counts, rows,
}, null, 2));
console.log(`wrote ${out}. Condition A rows need HUMAN labels before scoring (label + labeledBy:"human").`);
