# Final targeted fixes (2026-12-14)
**Stable fallback:** tag `stable-pre-final-fixes` (commit 9afeb90). No redesign, no new provider.
1. **Reusable guide from a finished session.** "Finish session" now opens a choice: *Practice now / Save a reusable guide / Finish*. One text-only request (`POST /api/lesson`, `lib/lesson*.ts`, same access rules and rate limit as coaching, no image) sends the scrubbed goal, the bounded conversation and ONLY the steps you confirmed. Gemini returns a general skill (title, ordered steps, an objective per step, two hints, card tips); output is validated (Zod), scrubbed of emails/links/dates/numbers, screened by the model-text risk policy, and limited to confirmed steps + 2. Labelled "AI-generalized, not independently verified". On any failure (fixture mode, timeout, invalid/unsafe output) an honest guide built from the confirmed steps is used. One-time tasks (`reusable:false`) say so and practice becomes optional. The card shows the reusable guide and a separate "What you did this time". Live Gemini check on a synthetic Zoom-from-Gmail session produced "How to join a Zoom meeting from an email invitation" with no names, dates or ids.
2. **Wording.** Practice, confirmation and card now speak to the learner ("you", "I finished this step", "I did it on my own"); no "volunteer"/"learner" third person. Each practice step shows its **objective before any hint**; only the solution is withheld. Outcomes are self-reported.
3. **Conversation context.** `contextFor` (lib/session.ts) keeps a bounded (14) conversation (goal, your explanations, clarification Q&A, last 3 suggestions) in React state, scrubbed, re-sent with every request (`context` form field) incl. new screenshots, voice questions and Companion Mode; the prompt treats stated facts as true. No storage, no old images.
4. **Home voice.** Talk button on the home page (text-only mode): speech fills the question box for review, never starts coaching, even for command-like phrases; microphone disclosure kept.
5. **Read-aloud repaired.** Found with REAL Chrome speech (`node scripts/speech-check.mjs`, real voices, audio unmuted): a cleanup effect in `ReadAloud` cancelled the automatic reading of every new instruction, so only the first was ever spoken. Fixed (it only stops speech it started). Also hardened `lib/speech.ts` (voices loaded async, cancel-then-speak delay, utterance kept alive, 3 s no-start watchdog with a visible fallback message). Enabling is an explicit click. After the fix real Chrome: first instruction, each new instruction once, Repeat and Stop all behaved. NOT tested: Document PiP window audio specifically, Edge, the student's speakers.
6. **Checks.** tsc, lint, build, Vitest 231, Playwright 37 (synthetic only; real-desktop tests never run automatically).

---

# Final usability corrections (2026-12-14, after the student's own test)
**Stable fallbacks:** tags `stable-pre-companion` (before Companion Mode) and `stable-pre-usability` (before this change).
1. **False safety stops fixed** (`lib/risk.ts`, used by `lib/adaptive.ts`; wizard-path `lib/safety.ts` untouched). Three outcomes: *ok* (coach), *pause* (legitimate sign-in/password/code screen or typing request: static "do this private step yourself" card, session continues, step is recorded on the skill card as a private step done by you), *stop* (credential disclosure or requests for secrets, card/ID numbers, payments, scam narratives, remote-access requests, malicious downloads, security-tool changes, prompt injection, asking us to certify content, model-declared unsafe). Bare words ("password", "sign in"), web addresses, "screen sharing" and TechBridge's own companion text no longer stop anything. `riskUnknown` alone now asks a clarifying question without steps. Reason codes (`signals`) are on stop/clarify/pause results and in a server log line (codes only). Prompt rewritten to the same contextual policy and to ignore TechBridge's own window in a captured desktop.
2. **Compact companion:** requests 340x420. Default: short instruction, I'm done, I'm stuck, Repeat, Talk, Show me (annotated screenshot on request), compact sharing indicator + Stop. Typing, auto read-aloud, Finish and Back are under "More".
3. **Desktop navigation:** a "What do you want to share?" explainer (window recommended; entire screen for Start menu/taskbar/switching, with the extra-exposure warning) before the browser picker, which still makes the choice. The bar says what is shared (screen, window or tab).
4. **Simpler Privacy Shield:** one consent per sharing session (reset on stop, restart, new session, or a changed share target), automatic local preparation, a single Send button, optional "Cover private areas". Each new frame starts with NO masks.
5. **Results.** Vitest 219+; Playwright 34 (synthetic everything; the tests drive Chrome's real Document PiP because a stub cannot replace that property). Live Gemini on synthetic desktop screens: Notepad from the desktop, Settings from the Start menu, a website from the address bar and the Text size step with the companion visible on screen were all coached with sensible targets; a sign-in screen paused; the fake support pop-up and "what is my bank password" stopped. Window size: automation cannot confirm Chrome honors 340x420 (screenshots use a 340x420 viewport); the student's own run should confirm.
6. **Not verified:** the student's real non-personal walk-through after these changes (desktop → open app → switch apps → several steps) with the real picker; Edge; real mic/speakers; whether false stops are gone on real Windows screens (only synthetic screens tested live).
Correction: earlier notes said companion screenshots came from a normal popup; they were Chrome's real Document PiP window (the stub assignment is ignored by the browser).

---

# Companion Mode + Visual Spotlight (2026-12-14)
**Stable fallback:** tag `stable-pre-companion` (= commit e69b3a0, before this work).
- **Floating companion** (Document Picture-in-Picture, Chrome/Edge desktop): `components/companion.tsx`, opened from the workspace. It is a portal of the SAME React session (same history, hints, practice, card): instruction in large text, I'm done, I'm stuck, Repeat / Stop reading, Ask, sharing status + Stop sharing, Finish. Main page stays as the fallback; the button is hidden if the browser has no Document PiP.
- **No tab switching:** "I'm done" grabs a frame from the existing local stream and the Privacy Shield (masks, preview, both consents) opens INSIDE the companion. Nothing is sent until the learner presses Send.
- **Share hardening** (`lib/use-screen-share.ts`): late permission answers after the session ended are discarded and their tracks stopped (epoch guard, was the known race); `selfBrowserSurface: 'exclude'` hides the TechBridge tab from Chrome's picker; sharing TechBridge itself is detected from the track label and explained once; an unchanged frame ("stale") and a changed share target get a note in the review step; stopped streams are handled. The UI explains tab vs window vs screen and recommends the window of the program being learned.
- **Spoken coaching:** optional "Read each new instruction aloud automatically" (once per new instruction, previous speech cancelled first), Repeat and Stop reading in both views.
- **Push-to-talk (P1):** `components/voice-button.tsx`; one phrase per press, never always-on, microphone and external speech-service disclosure, commands (done / stuck / repeat), questions are shown to the learner and sent only on confirm. Buttons and typing remain.
- **Visual spotlight:** Gemini's existing response gains an optional `target` ([ymin, xmin, ymax, xmax] on 0..1000, same single call). `lib/spotlight.ts` validates bounds, ordering, size; it is dropped unless a real screenshot was sent and status is next_action; never on stop/unsure/clarify. The client draws it (yellow outline, dimming, labelled arrow, Hide/Show toggle) only on the screenshot that answer was made for, only while the step is pending, and never if it overlaps a covered area. Labelled AI-estimated.
- **Tests:** Vitest 214; Playwright 30 (synthetic canvas screen, fake PiP popup, fake speech, mocked endpoints: companion shared state + in-companion privacy review, no extra picker, race, self-capture, stale frame, auto-read once with cancel, push-to-talk, spotlight placement at 800x600, 1920x1080 and 600x1000, hide on covered area/stale). Live Gemini produced a correct Wi-Fi box in the screenshots `gate-c-14..17`.
- **Verified for real:** Chrome's real `documentPictureInPicture` opens the companion with the live state (`scripts/pip-check.mjs`, synthetic content, mocked API). Automation cannot screenshot a real PiP window, so `gate-c-15..17` render the same component in a normal popup.
- **NOT verified:** a real shared non-personal application window end to end (needs the student's explicit go-ahead and choice of window), Edge, real microphone and speakers, calling `getDisplayMedia` from the PiP window (falls back to a message), older-adult usability, Spotlight accuracy beyond a handful of synthetic screens (the model's box can be off; it is labelled as a guess).
- Rule kept: automated tests and scripts never share or send the real desktop.

---

# Accessibility enhancement: Share my screen + Read aloud (2026-12-14)
- **Share my screen** (home and workspace): `getDisplayMedia()` via `lib/use-screen-share.ts`. The stream stays in the browser (no recording, no upload, no WebRTC). One still frame is drawn to a canvas only when asked, then goes through the existing Privacy Shield (masks, preview, two consents) and the unchanged `/api/coach` pipeline.
- "I did it" while sharing captures a fresh frame automatically (Privacy Shield opens with it; no second browser dialog). The learner still checks and confirms before anything is sent.
- Red sharing indicator with a large **Stop sharing** is always visible while sharing. All tracks are stopped on Stop, on New session, on Finish, on unmount, and the browser's own "stop sharing" is detected.
- Unsupported browser: button disabled; denied/cancelled/ended sharing: plain-language message. Manual upload and paste are unchanged.
- **Read aloud** (browser speech synthesis): Read aloud / Stop reading / Repeat on each instruction; written text stays; hidden if speech is unsupported.
- Verification: `e2e/screen-share.spec.ts` (6 tests) uses a canvas stub for `getDisplayMedia` and `speechSynthesis`. The real Chrome picker was reached once (real `getDisplayMedia` works in Chrome on this PC) but not as a repeatable test; a manual check by the student with the real picker and real speakers is still needed. Edge not tested.
- Known limit: a shared full screen can show private windows. The Privacy Shield mask boxes are the control; sharing a single window is safer and the UI says what is shared stays local.
- Process note: during one verification run I let Chrome auto-select the real screen, which captured the owner's actual desktop and sent that frame to live Gemini before I noticed. The three screenshots were deleted and never committed; the screenshot script now uses a synthetic stream only.

---

# Final corrections after ChatGPT review (2026-12-14)
1. Original goal: `goal` (first question of the session) is sent with every request next to the latest message and history; screened for risk; used in the prompt.
2. Labels: "Verified instruction" only for a live guide whose step AND source are verified. Sample-mode or draft steps show "Sample or draft instruction · not verified" (also on the card).
3. A curated (verified) step is used only with real screenshot evidence (image, or a labelled sample in sample mode), `status = next_action` and `match = clear`; otherwise the AI-labelled adaptive text or a clarification is shown.
4. Tests restored: axe on home, workspace, shield, confirm, card and stop screens; keyboard-only; 375px mobile overflow and touch targets (`e2e/accessibility.spec.ts`).
5. Skill card: repeated instructions (case/punctuation-insensitive) appear once and move to "confirmed" if the user ever confirmed them. Prompt now forbids repeating a done step. Print emulation of the live card fits one Letter page. A paper print is still the student's check.
6. Sensitive-information warning on the home screen (prominent), under the follow-up box, and in the Privacy Shield.
7. Final screenshots: `docs/screenshots/gate-c-1..9` (live Gemini, synthetic screens; #9 is the print view).
Regression: tsc, lint, build, Vitest and Playwright results are in the PR description.

---

# Handoff — Product revamp (2026-12-14), branch `gate-c/windows-gemini`

**Status: the wizard is replaced by a natural-language coach with two paths. Everything below was run on the final code.**

## What changed
- Home: one large question box plus optional screenshot (upload/paste), device Detect/Windows/iPhone. No goal list.
- **Verified path:** the model may propose a curated step; the unchanged deterministic gate (`lib/coach.ts`) decides whether it is shown. Shown with "Verified instruction".
- **Adaptive path** (`lib/adaptive.ts`, `POST /api/coach`): Gemini writes goal understanding, what it sees, ONE next action, where to look, why, hint, or a clarifying question. Always labelled "AI-generated guidance, not independently verified". Risk first: model risk flags, sensitive screens, or unsafe model-written text (passwords, payments, remote access, installs, links, phone numbers) become a static STOP that never echoes model text; the model can never certify a screen safe.
- Workspace: screenshot panel, coaching panel, "I did it" / "I am stuck", follow-up question, replace screenshot, step history, Finish. A step is never assumed done; pending steps are sent to the model as "unsure".
- Practice uses the steps the user confirmed. Skill card is built from the session: "Steps you did" (confirmed) vs "Also suggested (not confirmed)"; printable.
- Design decision: adaptive call uses `thinkingBudget: 0` (20-30 s otherwise). Sessions are client-side only; the earlier sessionStorage resume was dropped.

## Test results (final code)
| Command | Result |
|---|---|
| `npx tsc --noEmit` / `npm run lint` / `npm run build` | pass |
| `npx vitest run` | **204 passed** (new: adaptive, session, /api/coach) |
| `npx playwright test` | **8 passed** (new home/sample/stop spec + redaction). The old wizard e2e specs, including the axe and mobile checks, were deleted with the wizard and are NOT yet replaced |

## Live Gemini results (gemini-3.8-flash, synthetic screenshots, real calls, one run each, latency 3-14 s and variable)
Verified guide for "I can't read the small words" (Windows accessibility screen); adaptive guidance for Wi-Fi, print-one-page and attach-a-photo screens it has no curated content for, two consecutive Wi-Fi steps without repeating the done one; clarification when the screenshot lacked the toolbar; STOP for the fake support pop-up and for "what is my bank password". Screenshots: `docs/screenshots/gate-c-*.png`. This is a small demonstration, NOT an accuracy evaluation. The comparative evaluation has not been run.

## Limits
Adaptive text is AI-written and unverified; only the safety screens are deterministic. Synthetic images only; no real-user test. Accessibility of the new UI (axe, mobile) not re-tested. The old `/api/analyze` route still exists server-side. iPhone steps are still drafts. Fixture/sample mode is a labelled simulation and needs a sample screen.

## Needs the student
Real Windows screenshots for evaluation; the blank "who confirmed" lines in `docs/AI_USAGE.md` and D24; paper print check of the skill card; review, then decide on merge.

---

# Handoff — Gate C (2026-12-13), branch `gate-c/windows-gemini`

**Status: C2 (Windows tasks ready for manual verification). C1 (first live Gemini inference) has NOT happened: no API key is configured yet.**
Gate B's handoff follows, unchanged.

## Test results (Windows 11, Node 24.19, Chrome), run after the last code change
| Command | Result |
|---|---|
| `npx tsc --noEmit` | pass |
| `npm run lint` | pass |
| `npm test` | **178 passed** |
| `npm run build` | pass |
| `npx playwright test` | **22 passed** (includes Windows flow, pop-up stop, stale result, clipboard paste, axe, mobile) |
| `npm run smoke` / `npm run eval` | not run: no live provider configured |

## What the reviewer should look at
1. `lib/coach.ts`: platform gate, `popup-check` path, the no-steps screening (D27), final gate order.
2. `lib/vision/prompt.ts`: what the model is told and how screenshot text is treated as untrusted.
3. `lib/evaluation.ts` + `scripts/make-cases.mjs`: expected outcomes, blinded scoring.
4. `app/page.tsx`: epoch/abort guard for stale results.
Known limits: 0 steps verified; Microsoft source URLs came from a web search and need the student's review; fixture mode is a simulation; localhost checks are not authentication; Gemini terms say 18+ and the authorization is the student's statement (D24).

## Needs the student
1. Create the Gemini key and add it to `.env.local` yourself (never in chat or git).
2. Verify the Windows steps and capture the 8 screenshots: `docs/WINDOWS_VERIFICATION_CHECKLIST.md`.
3. Fill the blank "who confirmed" lines in `docs/AI_USAGE.md` and D24.

---

# Handoff — Gate B (2026-12-13)

*Gate A's handoff is preserved unchanged below.*

**Code commit under review:** `666fc2b` (GitHub, private: https://github.com/Ted2Py/techbridge-coach). Gate A was `f67782e`. A later docs-only commit adds this file.
**Diff for review:** `git diff f67782e 666fc2b -- app components lib tests e2e scripts content` (the repo is private; the reviewer will need the diff or files pasted).

## 1. Summary
| Phase | Done | Not done |
|---|---|---|
| B1 hardening | Audit of 4 files (docs/AUDIT_B1.md, 10 findings, all fixed except noted residuals). Sample spoofing closed, host/origin rules, 30 s deadline, final guide gate, injection + contradiction tests, redaction tests in a real browser, exact-blob test | Real authentication (out of scope; documented as not auth) |
| B2 Gemini | `GeminiVisionProvider` on `@google/genai` 3.9.0, structured JSON schema from the Zod contract, Zod still the real gate, tested with a fake client | **Never run against the real API. Blocked by config and by Google's age terms.** No latency or live outcome exists. |
| B3 tasks | text-size, bold-text, brightness, dark-mode, flashlight (on/off) with 12 draft steps and 4 source records; contextual safety rules; mobile, keyboard, axe checks | **0 steps verified.** Device/iOS unknown. Screen-reader testing (NVDA/VoiceOver) |
| B4 eval prep | 30 proposed synthetic cases (15/10/5; 9 dev / 21 final), A/B runner, metrics, manifest validator | Not frozen; images synthetic; zero runs |
| B5 acceptance | Playwright + axe in Chrome, screenshots | Other browsers, real phones |

## 2. Test results (run 2026-12-13, Windows 11, Node 24.19, Chrome)
| Command | Result |
|---|---|
| `npm run typecheck` | pass |
| `npm run lint` | pass, 0 warnings |
| `npm test` | 7 files, **170 passed, 0 failed** |
| `npm run build` | pass |
| `npx playwright test` | **17 passed**, 2 skipped (screenshot capture, needs `SHOTS=1`; run separately and passed) |
| `npm audit` | 0 vulnerabilities |
| `npm run eval -- --split dev` | BLOCKED as designed (fixture provider) |
| `npm run smoke` | BLOCKED as designed (no live provider) |

Browser tests that matter most: 3200x1600 PNG downscaled to 1600x800 with two overlapping masks, pixels inside the union read black and pixels just outside keep their color; output JPEG has no EXIF and is under 2 MB (input had EXIF); an EXIF-rotated JPEG is rotated before masking; consent clears on mask add/remove, new upload and new sample; with the server mode mocked to `gemini` and the request intercepted, the posted body contains the exact previewed bytes and none of the original file's bytes and no sample label; axe finds no WCAG A/AA violations on goal, shield, guide, teach-back, stop, clarify screens; keyboard-only flow works; 375px width has no horizontal scroll and no touch target under 40px.

Flakiness note: one redaction test timed out once under load because building the preview took several seconds; fixed the helper's wait and added a busy state, did not loosen assertions. The last two full runs passed.

## 3. Live provider status: **BLOCKED, no live evidence**
- No live request has been made to any provider. No model name, latency or response exists. Nothing in this repo is an SI result.
- Google's terms (https://aistudio.google.com/docs/terms): 18+, and no apps likely accessed by under-18s. The student prefers Gemini; the student's confirmation covered the coding assistant, not this API. Gemini cannot run without `GEMINI_ACCESS_CONFIRMED=true`, a key and a model.
- Alternatives: `local` provider (loopback OpenAI-compatible). No local model is installed; installing one needs approval.
- When permitted: `npm run smoke -- --case norm-02` records exact model, latency and raw outcome for one non-personal synthetic image.

## 4. Instruction content
**Verified: 0. Draft: 12** (text-size 3, bold-text 2, brightness 2, dark-mode 2, flashlight 3). Sources: 4, none reviewed. Live providers cannot use drafts (code + tests). Checklist: docs/VERIFICATION_CHECKLIST.md.

## 5. Evaluation dataset readiness
Proposed, expected outcomes pre-written, not frozen, never run. Weak points: only ~9 distinct normal screens, all synthetic; needs real device captures; condition A needs human scoring; cannot run condition B until some steps are verified. See evaluation/README.md.

## 6. Remaining risks and blockers
1. **Provider eligibility** (blocks all live evidence and therefore rubric items on SI validation).
2. **No device verification** (blocks live guides and condition B).
3. Safety rules are regexes: evadable, unmeasured false-stop rate on real data.
4. Fixture mode is a simulation; it demonstrates the pipeline, not recognition.
5. Rate limit and host checks are not authentication; local use only. Never deploy live modes.
6. Three-day schedule: live evaluation, pilot and video are at risk; decide 30 vs 15 cases.
7. The tests were written by the same assistant as the code; they have not been mutation-checked.

## 7. Screenshots (synthetic sample screens, sample mode)
docs/screenshots/{desktop,mobile}-{1-goal,2-privacy-shield,3-guide,4-teach-back,5-safety-stop,6-clarify}.png

## 8. Security and privacy checklist
- [x] No secrets in repo; `.env.local` ignored; no `NEXT_PUBLIC_` variables; `.env.example` has placeholders only
- [x] Original file never sent; only the flattened, re-encoded blob (browser test)
- [x] Fixture mode receives no image; server rejects images in fixture mode
- [x] Live providers refused on hosting platforms, non-loopback hosts, cross-origin and missing-Origin requests
- [x] Endpoint, model name and key are server-side env only; no client override
- [x] No analytics, storage, database or logging of images; object URLs revoked
- [x] Source links come from the curated, host-allowlisted list
- [ ] Provider retention/terms reviewed (no provider chosen)
- [ ] Screen-reader pass
- [ ] Real-device content verification

## 9. Decisions needing the student
D13 and D23 (provider), device/iOS, 30 vs 15 cases, committing synthetic eval images (docs/DECISIONS.md "Open questions").

## 10. Questions for the independent reviewer
1. Can any request shape produce a `guide` without passing `guideIneligibleReason`? (`lib/coach.ts`)
2. Do the contextual rules in `lib/safety.ts` open a bypass that Gate A's broader rules closed?
3. Is fixture-mode "label only" a sound way to prevent spoofing?
4. Are the Host/Origin/Sec-Fetch rules in `lib/analyze-handler.ts` correct for localhost, and do they wrongly rely on header trust?
5. Any problem in the A/B design (`lib/evaluation.ts`): leakage of expected answers, unfair baseline prompt?

## 11. Recommended next steps
1. Student reads `lib/coach.ts` and `lib/image.ts` and can explain them.
2. Resolve provider eligibility with Team Leader; pick a permitted provider.
3. Verify the 12 steps on a real iPhone; record dates.
4. Capture real non-personal screenshots; extend normal cases; freeze the manifest.
5. Run `smoke`, then `eval --split dev`, label condition A, then freeze and run `final`.

---

# Handoff — Gate A (2026-12-13) [ARCHIVED, superseded by Gate B above]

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
