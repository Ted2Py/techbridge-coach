# Decisions

Status: **A** = approved by student, **P** = proposed (needs student approval).

| # | Decision | Why | Status |
|---|---|---|---|
| D1 | Next.js 16 + TS 5.9 strict + Tailwind 4 + Zod 4 + Vitest, no DB | Matches spec; fewest moving parts | P |
| D2 | Pin TypeScript 5.9 not 7.x | Safer ESLint/Next tooling support | P |
| D3 | Draft steps usable only in fixture mode with `ALLOW_UNVERIFIED_STEPS=true`; live mode never | Gate A needs a slice but no device verification exists | P |
| D4 | Fixture provider keyed by `sampleId`; server rejects uploads without a sample ID in fixture mode | Spec 5: public sample mode must reject arbitrary uploads | P |
| D5 | Live adapter is OpenAI-compatible, loopback-only (`localhost/127.0.0.1/[::1]`, http), no retries, 30 s timeout, 300 max tokens; untested | No provider approved; avoids accidental external transmission | P |
| D6 | Output sanitized image as JPEG (quality ≤0.9, ≤1600 px, ≤2 MB) | Re-encoding drops metadata; small bodies | P |
| D7 | Goal "suspicious" always returns the static stop without a model call; "not sure" clarifies | Deterministic and safest | P |
| D8 | Only `text-size` enabled; other tasks shown as "later build" | Gate A scope | P |
| D9 | Self-hosted Atkinson Hyperlegible via npm | Legibility; no external font requests | P |
| D10 | Sample screens are SVG, rasterized client-side at 1.8x and sent through the same shield | No binary assets; samples exercise real redaction code | P |
| D11 | Stop rules are broad and fail closed; false stops to be measured | Spec 5 | P |
| D12 | Local git commits only; no push, no deploy | Spec instructions | A |

## Open questions for the student
1. Is using this coding assistant permitted (age/terms/competition AI rules)? Confirm with parent and Team Leader.
2. Which provider (if any) is approved for live mode, and on what machine?
3. Which iPhone and iOS version is the test device?
