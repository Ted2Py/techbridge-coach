# TechBridge Coach

*Help someone learn, not just fix their phone.*

A volunteer-facing coaching tool: pick a goal, cover private parts of a screenshot in the browser, and get **one** curated next step with a source link, then a teach-back prompt. Experimental student project for the 2027 Presidential SI Challenge (High School Standard Track). Specification: [TECHBRIDGE_MVP.md](TECHBRIDGE_MVP.md).

**Status: Gate A (vertical slice).** One task works end to end: *Make text bigger*. Everything runs in **sample mode** (canned results). **No live model has been run and no evaluation exists.** All step content is an unverified draft until the student checks it on a real iPhone.

## Run it

```powershell
npm install
copy .env.example .env.local
npm run dev        # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest (60 tests, no network, no vendor) |
| `npm run eval` | Intentionally fails in Gate A (no approved live provider) |

## How it works

1. **Browser:** upload or pick a sample, draw opaque boxes (mouse *or* numeric form), create a sanitized JPEG (boxes painted into the pixels, re-encoded, metadata dropped), confirm two checkboxes. Any edit clears consent.
2. **`POST /api/analyze`:** validates origin, size, real image format and dimensions, fields; screens typed text.
3. **`lib/coach.ts`:** retrieves approved steps for the goal, asks a `VisionProvider` to classify the screen and pick a step ID, validates the output with Zod, then applies policy. Order: **stop > clarify > guide**. The model never writes user-facing text.
4. **UI:** shows curated instruction, volunteer note, source link, mode badge, and progress buttons.

Provider modes (`VISION_PROVIDER`): `fixture` (default; canned decisions keyed by sample ID, **not SI**) and `local` (OpenAI-compatible endpoint on loopback only; implemented but **never run**, and needs your approval first). See [docs/DECISIONS.md](docs/DECISIONS.md).

## Docs

[DECISIONS](docs/DECISIONS.md) · [BUILD_LOG](docs/BUILD_LOG.md) · [AI_USAGE](docs/AI_USAGE.md) · [HANDOFF](docs/HANDOFF.md) · [ASSESSMENT](docs/ASSESSMENT.md) · [evaluation/](evaluation/README.md)

## Dependencies

next, react, react-dom, zod, @fontsource/atkinson-hyperlegible (self-hosted font, SIL OFL); dev: typescript 5, eslint 9, eslint-config-next, tailwindcss 4, vitest, tsx. Verified with `npm audit` on 2026-12-13: 0 vulnerabilities.
