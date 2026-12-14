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
| D12 | Local git commits; **private** GitHub repo `Ted2Py/techbridge-coach`, pushed after each milestone; no deployment | Student asked for a repo that is constantly updated | A |

| D13 | `GeminiVisionProvider` is implemented but **cannot be enabled** without `GEMINI_ACCESS_CONFIRMED=true`, a key and a model. No default model name. Never run against the real API. | Google's API terms, as fetched 2026-12-13, say "You must be 18 years of age or older" and bar apps "likely to be accessed by individuals under the age of 18", with no education or parental exception. Read the terms yourself: https://aistudio.google.com/docs/terms | P |
| D14 | Result modes are `fixture`, `local`, `gemini`, each with its own badge and result label | Student must always see which one answered | P |
| D15 | Fixture mode takes a sample label and **no image**; server rejects any image in fixture mode | Stops uploads from triggering canned answers (audit #1) | P |
| D16 | One `guideIneligibleReason` final gate in addition to earlier checks | Defense in depth; easy to explain | P |
| D17 | Live providers: loopback Host, same-origin browser request required, refused on hosting platforms, 20 req/min limit. Not authentication. | Audit #6 | P |
| D18 | Contextual safety rules replace single-word rules; labels are screened alone and joined; injection/link/phone patterns in labels stop | B3 requirement + audit #4 | P |
| D19 | Flashlight asks on/off (`variant`), with separate steps; wrong state yields clarify, never a tap | Spec 4.1 | P |
| D20 | Evaluation: 30 PROPOSED synthetic cases (15/10/5; 9 dev, 21 final), expected outcomes written first, not frozen; B-condition auto-labeled by code, A-condition needs human labels | Spec 7.1, B4 | P |
| D21 | Eval and live smoke tools refuse fixture mode, unconfigured providers and (for eval) 0 verified steps | No fixture result may count as evidence | P |
| D22 | Playwright uses the installed Chrome (no browser download); tests run against a production build in fixture mode | Avoid large downloads | P |
| D23 | Provider eligibility is **unresolved**, so no live request was made. A local model or a provider whose terms permit your age is the unblocking path; ask your Team Leader/organizers. | Spec 4.2 | **Needs you** |

| D24 | Gemini is enabled for Gate C on the student's statement (2026-12-13, in chat): "Gemini API access is authorized under the applicable terms." Google's published terms say 18+ (see D13). I did not verify this and cannot. Who authorized it and any written evidence: `Team Leader` (student to fill in). The code gates (`GEMINI_ACCESS_CONFIRMED`, key, model) are unchanged. | Student has final authority; the record must show whose statement it is | **Needs you** |
| D25 | Platform is a first-class field: request, goals, steps, sources and the model's own `platform` report must all agree, else clarify `platform_mismatch`. iOS steps never reach a Windows request and vice versa. | Platform mismatches must fail safely | P |
| D26 | `popup-check` goal has no steps. The model alone looks at the screen: risk -> stop, otherwise a clarify that says TechBridge cannot call the screen safe. | The pop-up demo must show real recognition, not a stop chosen by the goal | P |
| D27 | With zero approved steps a live model is still asked to screen the image (empty candidate list). It can only produce stop or clarify. Before: the model was never called, so a scam screen under an ordinary goal got "no verified steps". | Found while preparing the smoke test; risk must override coaching even before steps are verified | P |
| D28 | Stale-result guard: an epoch counter and AbortController; any result from before "Start over", a new screenshot or a new analyze is dropped. | Gate C audit item | P |
| D29 | Evaluation set replaced: 5 dev (synthetic) + 15 final (8 normal REAL Windows screenshots the student captures, 4 unsafe and 3 ambiguous synthetic). The iPhone set is archived in `evaluation/archive/ios-gate-b/`. Unsafe cases use ordinary goals (or popup-check) so the model has to recognise the risk. Scoring sheet is blinded and shuffled. | Gate C request | P |
| D30 | `evaluation/images/real/` is gitignored until the student has checked the screenshots for personal content. | "Never commit personal screenshots" | P |
| D31 | Default Gemini model recommendation `gemini-3.8-flash` (fallback `gemini-3.6-flash`). Google's model page lists them as current but does not state image input; the smoke test is the real check. | No assumed capabilities | P |
| D32 | Scope freeze (student, 2026-12-14): Identify -> Understand -> Coach -> Practice -> Confirm -> Take home. No pivots, no accounts, no database, no new providers. | Student decision | A |
| D33 | Practice hints, practice steps and the skill card are built ONLY from `content/steps.json` (3 hint levels: where -> which item -> full instruction). No model text. Draft steps appear only in sample mode; the card says DRAFT unless every step is verified. | "No unrestricted AI-generated guidance" | P |
| D34 | Assistance level is suggested from hints used but the volunteer chooses it; the card says "confirmed by the volunteer". TechBridge never claims it verified learning from a screenshot. | Honest completion | P |
| D35 | Natural-language goals use plain keyword rules (`lib/intent.ts`), need volunteer confirmation, and return "not supported" otherwise. | Mapping without model-written guidance | P |
| D36 | In-session progress is kept in `sessionStorage` (skill, device, step count only, never images) and offered as "Resume". | Persistence without accounts or a database | P |
| D37 | Student verified all 10 Windows steps on their own PC, Windows 11 Version 26H2 (Build 26300.10253, screenshot of winver shown in chat), 2026-12-14, and confirmed the 4 Microsoft pages match. Recorded in `content/steps.json` (osVerified/deviceVerified/verifiedDate) and `sources.json` (reviewedDate). PC model not recorded. iPhone steps remain drafts. Scam page URL updated to Microsoft's current page. | Verification is the student's, recorded as stated | A |
| D38 | Free-text question plus optional screenshot replaces the goal list. Two paths: verified (curated step through the unchanged final gate) and adaptive (model-written, labelled AI-generated, unverified). | Owner/reviewer rejected the wizard; keeps safety gate for verified content | P |
| D39 | One model call returns the verified-step proposal AND the adaptive text; a proposed step is replayed through `runCoach`, and if the gate refuses, the adaptive text is shown instead. | One round trip; the gate stays the only authority for "verified" | P |
| D40 | Risk first for adaptive: risk flags, sensitive screens, `cannot_help_safely`, or risky model-written words give a static stop; model never certifies safety; history and question are screened before any model call. | Model text is untrusted | P |
| D41 | Adaptive Gemini call sets `thinkingBudget: 0` (`MINIMAL` rejected by the model). | 20-30 s timeouts otherwise; 4-14 s now | P |
| D42 | Skill card and practice come from the session: only user-confirmed steps are "done"; others are "suggested"; stuck steps dropped; pending steps are reported to the model as unsure. sessionStorage resume dropped. | Never assume a step was done | P |

## Open questions
1. Which live provider (if any) is permitted for you? Gemini's published terms look like a blocker (D13).
2. Which iPhone and iOS version is the test device? (All 12 steps are drafts until you verify them; see docs/VERIFICATION_CHECKLIST.md.)
3. Keep the 30-case plan or fall back to 15?
4. Is it OK to commit synthetic evaluation images to the private repo? (It is ~1.2 MB.)
