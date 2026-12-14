/**
 * Paired baseline evaluation runner: NOT IMPLEMENTED in Gate A.
 * It fails on purpose so nobody mistakes fixture output for evaluation results (spec 7, 8).
 */
const provider = process.env.VISION_PROVIDER ?? 'fixture';
console.error(
  provider === 'fixture'
    ? 'BLOCKED: VISION_PROVIDER=fixture. Fixture output is canned and must never be counted as an evaluation result.'
    : 'BLOCKED: the paired runner (conditions A and B) is planned for Gate C and requires an approved live provider.',
);
console.error('No results file was written.');
process.exit(1);
