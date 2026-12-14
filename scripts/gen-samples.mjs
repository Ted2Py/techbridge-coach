// Writes public/samples/*.svg from scripts/screens.mjs. Run: node scripts/gen-samples.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { SAMPLES } from './screens.mjs';
mkdirSync('public/samples', { recursive: true });
for (const [id, svg] of Object.entries(SAMPLES)) writeFileSync(`public/samples/${id}.svg`, svg);
console.log(`wrote ${Object.keys(SAMPLES).length} samples`);
