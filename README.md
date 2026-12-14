# TechBridge Coach

*Help someone learn, not just fix their phone.*

A volunteer-facing coaching tool: ask in your own words, optionally add a screenshot (private parts covered in the browser), and get **one** next step at a time: a verified, sourced step when one exists, otherwise clearly labelled AI-generated guidance. Then practice and a printable skill card built from what you actually did. Experimental student project for the 2027 Presidential SI Challenge (High School Standard Track). Specification: [TECHBRIDGE_MVP.md](TECHBRIDGE_MVP.md).

**Status: Gate B (ready for independent review).** All five tasks exist, but every instruction is an **unverified draft** (0 verified, 12 draft). Everything you can click runs in **sample mode**, a labeled simulation. **No live model has ever been called and no evaluation has been run.** A Gemini provider exists in code but is blocked (see [docs/DECISIONS.md](docs/DECISIONS.md) D13).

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
| `npm test` | Vitest (170 tests, no network, no vendor) |
| `npm run e2e` | Playwright + axe in the installed Chrome (17 tests; 2 screenshot tests run only with `SHOTS=1`) |
| `npm run check` | typecheck, lint, tests, build |
| `npm run smoke` | One live provider call; refuses unless a live provider is configured |
| `npm run eval -- --split dev` | Paired A/B evaluation; refuses fixture mode, unconfigured providers and 0 verified steps |

## Platforms (Gate C)
Windows 11 (text size, mouse pointer size, Magnifier, pop-up check) and iPhone (five tasks). The learner picks the device first; a screen that does not match it never produces a tap. Windows steps are drafts until verified on a real PC (`docs/WINDOWS_VERIFICATION_CHECKLIST.md`).

## Live Gemini (optional, off by default)
Put these in `.env.local` (gitignored): `VISION_PROVIDER=gemini`, `GEMINI_ACCESS_CONFIRMED=true`, `GEMINI_API_KEY=...`, `GEMINI_MODEL=gemini-3.8-flash`. Then `npm run smoke -- --case dev-n1 --case dev-u1 --case dev-a1`. In live mode the redacted preview is sent to Google; the UI says so before you consent.

## How it works

1. **Browser:** upload or pick a sample, draw opaque boxes (mouse *or* numeric form), create a sanitized JPEG (boxes painted into the pixels, re-encoded, metadata dropped), confirm two checkboxes. Any edit clears consent.
2. **`POST /api/analyze`:** validates origin, size, real image format and dimensions, fields; screens typed text.
3. **`lib/coach.ts`:** retrieves approved steps for the goal, asks a `VisionProvider` to classify the screen and pick a step ID, validates the output with Zod, then applies policy. Order: **stop > clarify > guide**. The model never writes user-facing text.
4. **UI:** shows curated instruction, volunteer note, source link, mode badge, and progress buttons.

Provider modes (`VISION_PROVIDER`): `fixture` (default; a simulation keyed by sample label that receives **no image**, **not SI**), `local` (OpenAI-compatible endpoint on loopback only, never run) and `gemini` (official `@google/genai` SDK, **blocked** until eligibility is confirmed, never run). Each has its own on-screen badge. See [docs/DECISIONS.md](docs/DECISIONS.md).

## Docs

[DECISIONS](docs/DECISIONS.md) · [BUILD_LOG](docs/BUILD_LOG.md) · [AI_USAGE](docs/AI_USAGE.md) · [HANDOFF](docs/HANDOFF.md) · [ASSESSMENT](docs/ASSESSMENT.md) · [AUDIT_B1](docs/AUDIT_B1.md) · [VERIFICATION_CHECKLIST](docs/VERIFICATION_CHECKLIST.md) · [evaluation/](evaluation/README.md)

## Dependencies

next, react, react-dom, zod, @google/genai, @fontsource/atkinson-hyperlegible (self-hosted font, SIL OFL); dev: @playwright/test, @axe-core/playwright, typescript 5, eslint 9, eslint-config-next, tailwindcss 4, vitest, tsx. Verified with `npm audit` on 2026-12-13: 0 vulnerabilities.
