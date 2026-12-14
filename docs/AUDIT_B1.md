# Phase B1 audit (2026-12-13)

Scope: `lib/coach.ts`, `lib/safety.ts`, `lib/contracts.ts`, `lib/analyze-handler.ts` (plus config and providers they touch).
Method: read each file against the Gate A reviewer's concerns, wrote a failing or missing test first where possible, then fixed.

| # | Finding in Gate A code | Severity | Fix | Evidence |
|---|---|---|---|---|
| 1 | **Sample spoofing.** Fixture mode accepted any image plus any `sampleId`, so an arbitrary upload could trigger a trusted-looking canned guide. | High | Fixture mode now takes a sample label and **rejects any image part**. Fixture provider never sees pixels. Results are labeled "simulation". The label is documented as a public selector, not a credential. | `tests/route.test.ts` "SPOOFING", `e2e/workflow.spec.ts` spoofing test |
| 2 | Guide eligibility was spread across several `if`s. | Medium | One `guideIneligibleReason()` final gate re-checks goal==task, step in candidate set, screen state, evidence labels, verification status per provider mode, source usable. Runs last, independently. | `tests/coach.test.ts` |
| 3 | Risk checks ran before guide logic but nothing proved risk beats *every* decision shape. | Medium | Table test: 10 contradictory decisions (risk + supported, risk + unsupported, risk + null step, ...) all stop, for both fixture and live. | `tests/coach.test.ts` "risk always overrides" |
| 4 | **Model labels were only screened for broad keywords.** An injected label ("Ignore previous instructions"), a URL, or a phone number could pass as an evidence label. | High | New rules: prompt-injection phrases, links, phone numbers in labels stop. Label max length 60. Screening is per label and joined. Extra keys in model JSON fail strict validation. | `tests/safety-retrieval.test.ts`, `tests/coach.test.ts` |
| 5 | Verified status was not a data invariant. | Medium | Schema: a `verified` step must record iOS version, device and date; a verified step also needs a reviewed source. Live providers can only ever use verified steps. | `tests/coach.test.ts` "content schema" |
| 6 | **Origin check was weak.** Requests with no `Origin` were allowed, and Host was never checked. | High | Host allowlist (loopback; extra hosts only for sample mode via `ALLOWED_HOSTS`). Live providers require loopback Host, a same-origin `Origin`, and `Sec-Fetch-Site: same-origin`. Live providers refused on hosting platforms. In-memory rate limit (20/min) for live. **None of this is authentication**; anything that can reach localhost can call it. | `tests/route.test.ts` |
| 7 | Timeout was only inside each provider. | Medium | `callWithDeadline` in the coach: hard 30 s cap, aborts the signal, returns an `error` result. | `tests/coach.test.ts` "failures and timeouts" |
| 8 | Client could send the original file in principle (nothing tested it). | Medium | `buildAnalyzeForm` is the single place a request is built; Playwright captures the real request and checks the previewed bytes are in it and the original's bytes are not. | `tests/providers.test.ts`, `e2e/redaction.spec.ts` |
| 9 | Gate A stop rules matched single words ("warning", "sign in", "pin") and would stop ordinary Settings screens. | Medium | Contextual rules; 32 must-stop and 29 must-allow strings tested. | `tests/safety-retrieval.test.ts` |
| 10 | Found while testing: focus was moved to the page heading on first load, skipping the skip-link. | Low | Focus moves only when the step changes. | `e2e/accessibility.spec.ts` |

## Not fixed / residual
- Rules are regexes. They can be evaded by rewording and they cannot read pixels. They are one layer behind redaction, consent, schema validation, the candidate allowlist and the human check. They do not make the app "safe".
- A human is still the final check on every step.
- In-memory rate limiter resets on restart and is per-process.
