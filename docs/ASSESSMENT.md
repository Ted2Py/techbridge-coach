# Technical assessment of TECHBRIDGE_MVP.md (2026-12-13)

## Blockers to resolve before any live use
1. **Tool/provider eligibility.** The spec itself says Claude consumer services are 18+ and Claude Code may only be used where its terms permit the operator. The student is a ninth grader. **The student, a parent and the Team Leader must confirm** that using this coding assistant is permitted under its terms and the competition's AI rules. This assessment cannot settle that. See AI_USAGE.md.
2. **No live provider is approved.** Gemini API is excluded by the spec. No local vision runtime is installed (`ollama` not found). Live evaluation is therefore blocked, and the plan must not assume otherwise.
3. **No verified iOS content.** No test device/OS is recorded, so every step is a *draft*. The one Apple page fetched returned only a table of contents, so nothing was verified from it.

## Contradictions and gaps found
- *"Keep unverified entries disabled"* vs. *Gate A needs one task end to end.* Resolved by allowing draft steps **only** in fixture mode behind `ALLOW_UNVERIFIED_STEPS=true`; live mode can never use them (code + tests).
- *Public sample mode must reject uploads* vs. *P0 needs upload + redaction.* Resolved with two server modes; in fixture mode the server rejects any request without a known `sampleId`.
- Fixture decisions are keyed by `sampleId`, so fixture mode tests the **pipeline logic**, not image understanding. The server does not check that the image matches the sample ID. Acceptable for sample mode; must never be described as recognition.
- Evidence-label checking trusts the model's self-reported labels (spec admits this is not OCR). The stop rules are deliberately broad (e.g. "sign in", "warning") and will cause false stops; this must be measured at Gate C.
- Spec asks for bounded retries; Gate A uses none (simpler, fails closed).
- Apple's page offers iOS 17/18/26/27 variants, so menu labels must be checked against the actual test device before steps are marked verified.
- No rate limiting on the endpoint. Fine for local-only; required before any public deployment.

## Risks
- **Schedule:** 30 eval cases + pilot + video by Wed 10 PM is aggressive. Recommend the spec's fallback (10 benign + 5 challenge) and decide by Tuesday.
- **Evaluation needs real images.** Current samples are SVG drawings rasterized in the browser; frozen eval cases should be PNG/JPEG files from a test device or exported synthetic images.
- **Overclaiming.** Keep "sample mode" labels everywhere; do not cite fixture runs.

## Recommended stack (implemented)
Next.js 16 (App Router) + TypeScript 5.9 strict + React 19 + Tailwind 4 + Zod 4 + Vitest. TypeScript 7 exists but 5.9 has the safest tooling support. No database, no vendor SDK; the provider is a ~60-line `fetch` adapter against the OpenAI-compatible chat-completions shape, loopback only.

## Phases
- **Gate A (done):** vertical slice, text-size, fixture mode, contracts, tests.
- **Gate B:** device-verified steps for all five tasks (or documented reduction), prompt-injection/timeouts tests, repeat-step flow polish, manual browser checks, one Playwright smoke test.
- **Gate C:** `scripts/evaluate.ts`, frozen cases, paired run if a provider is approved (else document the blocker), pilot or proxy evidence, screenshots, rubric mapping.

## Update 2026-12-13 (Gate B): provider eligibility
Google's Gemini API terms (https://aistudio.google.com/docs/terms, read 2026-12-13 via an automated fetch; re-read them yourself) state users must be 18 or older and prohibit use in apps directed to or likely to be accessed by under-18s, with no education/parent exception. This is the same concern your spec raised. Recommendation: do not run Gemini. Ask your Team Leader which provider is permitted, or use a local open-weight vision model (needs your approval to install). The code supports `local` (OpenAI-compatible, loopback) and `gemini` (blocked).
