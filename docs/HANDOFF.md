# Handoff — Gate A (2026-12-13)

*Prior gate handoffs are preserved below this one as they are added.*

**Code commit under review:** `f67782e` (`Gate A: vertical slice for the text-size task (sample mode)`). A later docs-only commit may add this file; run `git log` to see it.
**Provider status:** fixture only. **No live model call has ever been made. No evaluation exists.** Step content is unverified draft.

## Implemented
- Goal selection (only *Make text bigger* enabled; "suspicious" → static stop; "not sure" → clarify).
- Privacy Shield: PNG/JPEG upload or sample, drag boxes or numeric (keyboard) boxes, remove/clear, flatten into a new JPEG, preview of the exact outgoing image, two consent checkboxes, consent cleared on any edit.
- `POST /api/analyze`: same-origin check, content-length cap, multipart parse, Zod field validation, real PNG/JPEG parsing (rejects SVG, GIF, APNG, truncated, >2 MB, >1600 px, <64 px).
- Constrained pipeline (`lib/coach.ts`): precheck text → goal routing → retrieval → provider → strict Zod output → risk policy → abstention checks → curated guide.
- Distinct UI states: guide, stop (⛔, red), clarify (❓, blue), error (⚠️, amber); mode badge; source link from allowlist; sanitized preview shown beside result.
- Progress buttons, teach-back with four outcomes, local recap, non-identifying JSON download.
- `VisionProvider` interface, fixture provider, loopback-only OpenAI-compatible adapter (**untested against any endpoint**).

## Files
Created everything (fresh repo). Key: `lib/coach.ts`, `lib/analyze-handler.ts`, `lib/image.ts`, `lib/safety.ts`, `lib/contracts.ts`, `lib/config.ts`, `lib/vision/*`, `components/*`, `app/page.tsx`, `content/*.json`, `tests/*`, `docs/*`. Deviations from spec paths: added `lib/analyze-handler.ts` (testable route logic), `lib/image.ts`, `lib/redaction.ts`, `lib/config.ts`, `app/api/mode`, `docs/ASSESSMENT.md`.

## Architecture / data flow
Browser (mask → flatten → JPEG blob) → multipart POST → handler (validate) → `runCoach` (retrieve → `VisionProvider.analyze` → Zod → policy) → one of `guide|stop|clarify|error` built only from curated/static text → UI. Nothing is stored; no logging; no browser storage.

## Tests (run 2026-12-13, Windows, Node 24.19)
| Command | Result |
|---|---|
| `npm run typecheck` | pass, 0 errors |
| `npm run lint` | pass, 0 errors/warnings |
| `npm test` | 5 files, **60 passed, 0 failed** |
| `npm run build` | pass |
| `npm run eval` | exits 1 on purpose (blocked) |
| `npm audit` | 0 vulnerabilities |

Manual (built-in browser, dev server, sample mode): happy path for *Settings home* → guide; *Fake support warning* → stop; consent checkboxes disappear after adding a box; pixels inside a mask in the exported preview read RGB (0,0,0) and a pixel outside stays white. **Not done:** screen reader, keyboard-only pass, mobile width, Playwright, other browsers, the other samples in the UI, a real upload.

## Known bugs / limitations
- No live model run; live adapter unverified. Fixture mode keys on `sampleId`, so it demonstrates pipeline logic, **not** image understanding, and the server does not check the image matches the sample ID.
- All steps are drafts, source pages not reviewed, iOS version unknown.
- Only 1 of 5 tasks. Next step after the final instruction (slider) has no "next screen"; the volunteer reports completion.
- Stop rules are broad (e.g. "sign in", "warning", "pin"); false stops likely and unmeasured. Rules only screen typed text and model-reported labels; there is no OCR.
- No rate limiting, no retries, no CSP header. Local use only.
- Tests have not been mutation-checked. Client-side redaction has only been verified manually.
- Spec says server must reject public uploads *if deployed*; implemented, but deployment verification is not done (and not approved).

## Safety and privacy
No secrets in repo (`.env.local` ignored; no `NEXT_PUBLIC_` vars). Original file never sent; only the re-encoded canvas image. Live endpoint restricted to loopback; draft steps impossible in live mode; fail closed on misconfiguration. Object URLs revoked on replace/reset/unmount. No analytics, no external fonts or requests (the only outbound link is the user-clicked Apple source). Provider retention policies not reviewed because no provider is chosen.

## Decisions requiring your approval
See `docs/DECISIONS.md` D1–D11, plus: **(1)** confirm that using this coding assistant is permitted (age/terms/competition rules) — blocker for continued AI-assisted work; **(2)** approve a live provider or declare live evaluation blocked; **(3)** name the test iPhone/iOS; **(4)** keep 30 eval cases or fall back to 10+5.

## Questions for the independent reviewer
Is `decisionIsRisky` / `screenText` ordering sound? Any way to get a guide without a matching model decision? Does the flatten step in `components/privacy-shield.tsx` ever send unmasked pixels? Is origin checking in `lib/analyze-handler.ts` sufficient for local use?

## Recommended next steps
1. Student reads the code and answers the explanation questions in the spec (§11).
2. Verify the three text-size steps on a real iPhone; update `content/` and sources with dates.
3. Send this handoff to ChatGPT for review; triage findings P0→P2.
4. Gate B: remaining four tasks, Playwright smoke test, injection/timeout tests, keyboard and screen-reader pass.
