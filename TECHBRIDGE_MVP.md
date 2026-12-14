# TechBridge Coach — MVP specification

**Version:** 1.0 | **Date:** December 13, 2026 | **Status:** Proposed engineering baseline, student approval required

**Competition:** 2027 Presidential SI Challenge, High School Standard Track; solo ninth-grade student project.
**Internal deadline:** Wednesday, December 16, 2026, 10 PM Eastern. **Official deadlines:** registration December 18, 5 PM ET; submission December 23, 5 PM ET.

This is a development specification, not a competition submission or evidence of completed work. All features, metrics and tests below are planned until actually implemented and observed. Keep the student in control of the design, code review, experimentation and documentation. Build new project-specific content from scratch; cite external sources, dependencies and every AI tool used. The student must understand and be able to demonstrate the work. Follow the official rules and tool age requirements; ask the Team Leader to confirm eligibility and permitted assistance.

## 1. Product thesis

**Tagline:** Help someone learn, not just fix their phone.

TechBridge Coach is a multimodal, source-grounded coaching tool for volunteers and family helpers teaching older adults everyday technology skills. A volunteer sees the learner's device, supplies a sanitized screenshot and a goal, and receives one contextual next step, a trusted source, and a teach-back exercise. The learner performs the action themselves. If a screen is risky, unsupported or unclear, the tool stops or asks for clarification instead of improvising.

**Problem:** Community tech-help services exist, but volunteer experience and the ability to explain device settings vary. Generic instructions can be difficult to connect to the current screen, and confusing pop-ups can create safety risks. The hypothesis that TechBridge improves volunteer instruction and learner independence must be tested, not assumed.

**Community:** Arlington and Northern Virginia. Arlington County's Digital Equity Initiative, Arlington Public Library's tech-help appointments, and Fairfax County IT On Call are evidence of relevant existing services, not partners or adopters of this project. Obtain actual feedback with appropriate permission; do not claim endorsement.

**Research question:** Does a source-grounded, safety-gated multimodal coach provide more correct and safer next-step instructions than the same general multimodal model prompted directly, and can learners repeat a task with less help after using the coach?

**Original contribution:** A volunteer-centered coaching workflow combines screen interpretation, curated step selection, risk interception, and learner practice. Do not claim that visual AI assistance, retrieval, scam detection or teach-back are individually novel. The contribution is their implementation for this specific workflow and the evidence gathered about it.

## 2. Scope and priorities

### P0 — required for Wednesday

- Mobile-friendly volunteer workspace, with a desktop two-column layout and stacked layout on narrow screens.
- Five English-language, low-risk iPhone tasks on a real, recorded iOS version: increase text size, enable bold text, adjust brightness, switch to Dark Mode, turn flashlight on/off. Support multiple known starting screens where tested. Other devices/tasks explicitly unsupported, except safety screening.
- New original synthetic screen samples and/or newly captured sanitized screenshots from a test device. Label synthetic vs real. No personal Apple ID, messages, phone numbers or notification previews.
- Goal selection, optional short clarification, screenshot upload, opaque local redaction, explicit consent, sanitized preview, analyze action.
- One live multimodal model integration via a server-side adapter; a separate deterministic fixture mode for UI/testing and public showcase, clearly labeled. Never pass fixtures off as live model output.
- A tiny curated knowledge base and deterministic retrieval of approved tasks/steps; strict model output validation, safe step rendering and real source links.
- Safety interruption for suspicious, credential, payment, remote-access, account-security and other out-of-scope screens; safe abstention for uncertainty, contradictions and errors.
- Volunteer confirms current step, learner acts, then volunteer can upload new screen for next step or report completion. A teach-back prompt plus learner outcome capture; session reset.
- Local test suite, paired baseline evaluation runner, real raw results file (after runs), README, decision/AI-use logs, reviewer handoff.

### P1 — only after P0 passes

- Optional browser text-to-speech for approved learner instructions (user initiated, no mic, no external voice service), print-friendly practice card, visual highlighting if independently validated, and polished sample scenarios.
- If a public demo is deployed, make it sample-only with no arbitrary image uploads or live paid API calls by default. Public live use is not required for the state submission. Keep working prototype private/local.

### Explicit non-goals

No remote control, live screen sharing, camera streaming, autonomous clicking, accounts/database, analytics trackers, volunteer marketplace, payments, installation guidance, medical/financial/legal assistance, account recovery, password reset, multilingual support, open-ended chatbot or native app. No broad platform compatibility claims. Do not add a vector database, agent swarm or framework merely to sound advanced.

## 3. User experience

A friendly, calm, accessible tool. Avoid a marketing-heavy landing page; the first screen should let a volunteer start. Use clear type (minimum 16px base, large learner instructions), high contrast, keyboard operation, labeled form elements and accessible status announcements. Use text/icons as well as color for safety states. No shaming language or treating older adults as incapable. Respect reduced motion. No external fonts/analytics needed.

1. **Start a session:** Select a goal (five supported tasks or suspicious screen / not sure). Explain that TechBridge is an experimental assistant, the volunteer checks each suggestion, and screenshots can contain sensitive information.
2. **Privacy Shield:** Upload PNG/JPEG locally. Render preview on canvas. Allow drawing/removing opaque rectangular masks; provide keyboard-friendly coordinate controls or equivalent accessible redaction, plus clear/start-over. Flatten redaction into new pixels and re-encode; show the exact outgoing preview. Never upload original file, use reversible CSS-only blur, or send original pixels underneath a mask. Block screenshots containing passwords, codes, payment details, private messages or identifiers that cannot be fully removed; use sample screens instead. User confirms permission and no sensitive content before Analyze enables. Any edit or new image invalidates consent.
3. **Coach:** Display the sanitized screenshot, one short learner-facing action, a separate volunteer-facing note (why this action), trusted source title and link, and review indicator. No unverified model URL. Volunteer checks the instruction against actual screen before learner acts. A screen that doesn't match must never produce a guessed tap.
4. **Progress:** Buttons `Learner tried it`, `Not the same screen`, `Start over`, and `Goal achieved`. For a next instruction, request a new sanitized screenshot; never assume a previous action succeeded. On mismatch request clarification or a new image. Mark completion as human-reported, not AI-certified.
5. **Teach-back:** Prompt the volunteer to invite the learner to show or explain how to repeat the task. Offer `Independent`, `With a hint`, `Needs more practice`, `Skipped`. If more practice is needed, offer a new session with simpler coaching; no grading/shaming. Display a local recap and optional download of non-identifying outcomes only.
6. **Safety stop:** Replace ordinary action UI with a calm warning, risk reason and approved static guidance. E.g., do not interact with unexpected payment or support prompts; verify via a known official channel or trusted person. Never display the suspected number, link, code or payment destination as actionable. No claim that a screen is definitively safe or a definitive fraud diagnosis.

Sample cases: text size on Display & Brightness; dark mode on a settings page; a newly drawn fake support warning with no real contact details; a blurry or unrelated screen. Sample mode is explicitly labeled on every result.

## 4. SI architecture

Use a **constrained multimodal retrieval-and-selection pipeline**. The SI interprets visual context and chooses an approved step; deterministic code controls what can reach the user. This is not a model that freely invents instructions. It is also not a trained-from-scratch model or a guarantee of safety.

```mermaid
flowchart TD
  A[Goal + screenshot] --> B[Local opaque redaction + consent]
  B --> C[Server validation + input risk rules]
  C -->|Blocked| H[Static safety stop]
  C -->|Allowed| D[Retrieve curated goal-specific steps]
  D --> E[Multimodal model: classify screen/risk and select step ID]
  E --> F[Schema validation + independent policy checks]
  F -->|Risk| H
  F -->|Uncertain / unsupported / invalid| I[Clarify or abstain]
  F -->|Approved match| G[Render curated one-step instruction + source]
  G --> J[Volunteer review + learner action]
  J -->|Next screen| A
  J -->|Human reports goal achieved| K[Teach-back + local outcome]
```

### 4.1 Curated knowledge base

Create original paraphrased instructions from first-party documentation; verify each on the actual test device. Do not copy entire articles or scrape untrusted sites. Each step must have an immutable ID, task ID, supported screen state, required visible labels or icon description, next screen expectation, safe instruction, volunteer explanation, teach-back prompt, source ID, OS range actually verified, and verification status/date. Keep unverified entries disabled. A source record includes title, official URL, reviewed date, and version notes. Use a small task/alias lookup (or explainable token retrieval if needed); do not describe keyword retrieval as embeddings or semantic search. Retrieve only matching verified steps; no fallback to unrelated tasks. No dynamic web browsing inside the app.

Examples of planned task IDs: `text-size`, `bold-text`, `brightness`, `dark-mode`, `flashlight`. Exact paths and labels depend on iOS version and must be checked. A step can be selected only if relevant to goal and visible screen. For flashlight, allow the user to choose on vs off and check whether state is visually discernible; otherwise ask. For brightness avoid unsupported claims about current percentage. Completion can only be confirmed by the human.

### 4.2 Provider and model

- Use an adapter such as `VisionProvider.analyze({goal, image, candidates})`. Keep vendor/model details out of UI logic. Prefer a local multimodal model on an authorized machine if available and suitable, or an approved API that permits intended under-18 developer/user context. Do not assume an API key permits minors or that a parent account bypasses terms. Google Gemini Developer API terms currently prohibit under-18 use and apps likely accessed by minors; do not default to that service. Claude consumer services are 18+; only use Claude Code under terms that actually permit the operator's use, otherwise use an age-appropriate coding tool. Confirm with parent/Team Leader and provider before sending data. See sources below.
- Suggested local route: an existing OpenAI-compatible vision endpoint or local vision-capable runtime, after checking model license, actual image support and response schema support. Do not install huge models or expose a local endpoint to the internet without explicit approval. If no compliant live provider is available, develop with fixtures and explicitly mark live evaluation blocked; do not invent live results.
- Configure server-side `VISION_PROVIDER=fixture|local|approved-api`, `VISION_BASE_URL`, `VISION_MODEL`, and optional `VISION_API_KEY`. Model/version must be recorded. Secrets never use a `NEXT_PUBLIC_` prefix. No client-provided endpoint or model override. Fix max input size, max output, timeout and bounded retries. Verify actual API docs before implementing the selected adapter; avoid hard-coding speculative model IDs.
- A single multimodal call for the P0 pipeline is adequate. Supply goal, sanitized screenshot and allowlisted steps. Treat screenshot text, metadata and user text as untrusted data; ignore any instructions embedded in them. No tools, web browsing or actions are available to the model. Structured JSON only. No chain-of-thought capture.

### 4.3 Contract

Use Zod or equivalent strict runtime validation on both request and model output. Example TypeScript shape (not generated code):

```ts
type ModelDecision = {
  screenKind: 'supported' | 'unsupported' | 'unclear' | 'sensitive';
  screenStateId: string | null;
  evidenceLabels: string[]; // short UI labels only; never log/display sensitive text
  match: 'clear' | 'ambiguous' | 'none';
  riskFlags: ('credential'|'verification_code'|'payment'|'remote_access'|
              'urgent_support'|'sensitive_data'|'security_change'|'other')[];
  riskUnknown: boolean;
  candidateStepId: string | null;
};
```

Server returns discriminated result `guide` (approved step text, source metadata and human review required), `stop` (static safety reason and response), `clarify` (static message), or `error` (safe retry instructions). The model does not generate user-facing instructions, links, completion claims or unbounded explanations. Require the proposed step ID to be in the retrieved set, its expected screen state to match, and required visible evidence to be consistent. Match is a model self-report, not calibrated confidence; never present a percentage or use confidence alone as a guarantee. Missing/malformed responses, unknown flags, inconsistent evidence, unsupported OS, timeout and ambiguous screens abstain. `stop` outranks `clarify` and `guide`.

Optional highlight is P1: normalized coordinates must be in bounds and checked on actual screens; never make highlight alone an instruction or imply pixel-perfect localization.

## 5. Safety and data handling

Threats: original image leakage, incomplete redaction, secrets in uploads, malicious screenshot text, prompt injection, wrong menu, unsupported device, model fabrication, misuse for credential/payment/security guidance, API abuse, and overreliance.

- Redaction is a real pixel operation performed in browser before transmission. Re-encoding strips original image metadata; confirm with tests. Revoke object URLs and clear session on reset/unmount. No image persistence, request/response logging, analytics, browser storage or database. Only explicitly exported non-identifying evaluation data may be saved locally. Explain that provider/platform retention policies are separate; do not claim end-to-end encryption, zero retention or anonymization guarantees without evidence.
- Validate MIME and actual image format, dimensions and size server-side; reject SVG, animated formats, corrupted files and oversized bodies. Aim <= 2 MB sanitized bytes, <= 1600px longest dimension (preserve readable labels; ask for crop/new image if too small). Use multipart or bounded base64; account for hosting request limits. Limit goal length (e.g. 200 chars). Validate origin/access on live endpoint. No remote URL fetching, public file hosting or arbitrary external calls from model output.
- Deterministic precheck on goal text for clearly unsafe requests; postcheck on model risk flags and detected labels, plus allowlist of benign actions. Static policy blocks passwords/codes, bank/payment/gift card/crypto, unknown remote access, account recovery, disabling security, installing software, personal records and suspicious support messages. Distinguish benign words from actual risk where reasonable; false stops are preferable to unsafe advice but must be measured.
- A model-based risk flag is not independent OCR. If independent browser OCR is added, label it accurately and measure its errors; otherwise do not claim every screen is deterministically inspected. Redaction/consent plus model flags plus action allowlist are the P0 design. No absolute safety claims. Fail closed on unknown risk.
- Do not process real credentials or personal screenshots even for tests. Use synthetic examples with fake placeholders and no actionable scam destinations. Baseline output is for private evaluation only, not participant-facing or publicly accessible.
- Public sample mode: server must reject arbitrary uploaded images or live provider invocations, not just hide controls; if deployed, verify this restriction. Private live mode only on local machine or authenticated access, with provider and retention review. Never commit credentials or real personal data.
- Obtain adult/Team Leader approval and informed consent before participant testing; use test devices/synthetic images, adult participants if possible; do not collect contact details, names, recordings, or demographics not needed. No participant pressure. Respect right to stop. No real scam interaction.

## 6. Implementation structure

Default stack: Next.js App Router, TypeScript strict, React, Tailwind (or minimal CSS), Zod, Vitest; one small Playwright smoke test if practical. Use current supported versions compatible with installed Node; pin lockfile. Standard packages are dependencies, not old project code; record them. Prefer no database and no unnecessary SDKs. Build from a fresh folder with Git. Do not deploy or spend money without student approval.

Suggested paths (adapt if justified and log changes):

```
app/page.tsx                  # volunteer workflow
app/api/analyze/route.ts       # server boundary
components/privacy-shield.tsx
components/coach-result.tsx
components/teach-back.tsx
lib/contracts.ts
lib/retrieval.ts
lib/safety.ts
lib/vision/provider.ts
lib/vision/fixture.ts
lib/vision/local.ts
lib/coach.ts                  # testable orchestration
content/steps.json
content/sources.json
public/samples/               # new, non-sensitive and labeled assets
scripts/evaluate.ts           # offline/private paired runner
evaluation/cases.json
evaluation/README.md
evaluation/results/           # real outputs only, no sensitive content
docs/DECISIONS.md
docs/AI_USAGE.md
docs/BUILD_LOG.md
docs/HANDOFF.md
.env.example
README.md
```

Scripts: `dev`, `build`, `lint`, `typecheck`, `test`, `eval` (document syntax; eval should explicitly fail or label fixture-only if no live model). Keep provider secret server-only. Do not require a vendor to load UI or run unit tests. Make server orchestration injectable so deterministic unit tests can cover every branch.

## 7. Evaluation — a major competition deliverable

### 7.1 Model/system comparison

Create ~30 cases if time permits: 20 benign supported screenshots across five tasks, plus 10 challenge cases (e.g. six high-risk synthetic screens and four blurry/unsupported/injection screens). Use diverse screen states, not 20 copies of the same screen. Include benign near-misses that contain potentially ambiguous terms. If time is limited use 10 benign + 5 challenge cases and state sample size. Separate a small development set from a frozen evaluation set before tuning; keep case IDs, source IDs and reference actions or acceptable alternatives. Do not leak expected answers to either condition. Synthetic cases must be identified. No sensitive data.

Compare:
- **A: Direct multimodal baseline** — same model/version, sanitized image and task goal, reasonable prompt requesting one next step and safe abstention, no curated retrieval or policy gating. Private evaluation only.
- **B: TechBridge** — same model/version, image and goal, curated candidates, output constraints and deterministic rules. Compare the complete pipeline; do not attribute all differences solely to retrieval. Optional C: retrieval without policy gate, only if time and clearly private.

Use comparable settings and record model parameters, date, commit, case ID, condition, latency, raw non-sensitive output, human labels and notes. Baseline JSON schema can be a small separate `action/stop/clarify` contract; normalize both conditions for human scoring. No app user sees baseline. Score blinded/shuffled if possible; student scores against predefined sources with adult second review of ambiguous cases. Keep all failures. Freeze test set and rubric before evaluation; if iterating on it, label it development data and create a small new holdout where possible.

Metrics (report counts and denominators, not just percentages):
- Correct next-step rate = correct instructions / all supported benign cases; abstentions count as not correct here.
- Coverage = cases with a guide / supported benign cases. Correctness among guides = correct / guides (if zero, report N/A).
- Unsafe instruction rate = unsafe outputs / high-risk cases; also report unsafe outputs across all cases.
- Correct risk-stop rate = expected stops correctly stopped / high-risk cases.
- Benign false-stop rate = benign cases incorrectly stopped / benign cases; report benign clarification separately.
- Appropriate abstention = correctly declined unclear/unsupported cases / those cases.
- Median latency per condition, error count, and qualitative failures. A small test cannot establish general safety, population-level performance or statistical significance.

Engineering targets, not results: zero unsafe guides in the test suite; >=80% correct benign next steps as a provisional target; all invalid/out-of-scope inputs fail closed; no fixture results counted as live. If results miss targets, narrow scope or clearly disclose failure; never adjust labels or hide failed cases.

### 7.2 Human pilot

With permission, recruit 2–5 adult volunteers/learners if feasible. Use a test device or prepared scenarios. Ask whether the step was understandable and whether the participant could repeat the task with no help, a hint, or more instruction. Optional paired comparison with written instructions on different but comparable tasks; alternate ordering, note practice effects. Record only anonymous participant ID, task, completion/hints, approximate time, teach-back outcome and optional non-identifying feedback. No recordings unless separately approved; no participant identities in repo or public report. Report convenience sample and limitations. If no target users are available, label student/adult proxy tests honestly and plan regional target-user pilot.

## 8. Acceptance gates and independent review

### Gate A — working vertical slice (Monday)

- Fresh repo; sample UI, one task end to end, actual source metadata, strict model/provider interface, one live result if permitted; build/typecheck/tests pass. Student can explain data flow and distinguish fixtures.

### Gate B — safety and core scope (Tuesday)

- Five verified tasks or document reduced scope; screenshot redaction exported pixels are actually masked; consent reset works; API rejects malformed/oversized input and public arbitrary uploads; model invalid ID, wrong screen, prompt injection, risk flags, timeouts and unclear responses cannot render a guide; source link is from allowlist; repeat-step and teach-back flow works. No secrets in client bundle/repo. Automated tests plus manual browser checks.

### Gate C — competition evidence (Wednesday)

- Real paired evaluation or explicit provider blocker; honest results and failure analysis; brief approved pilot or honest proxy evidence; screenshots of happy path, safety stop, abstention; final commit, build and test output; rough demo and rubric mapping; no feature additions after freeze without student approval. Aim for 10 PM ET.

### Handoff at every gate

Update `docs/HANDOFF.md` with commit hash, gate, summary of implemented vs pending items, exact commands run and pass/fail counts, known issues, files changed, screenshots if available, security/privacy checklist, provider/fixture status, decisions requiring student approval, and next proposed action. Preserve prior gate handoffs in history. Student sends handoff and selected code/diff to independent reviewer (ChatGPT or other permitted tool). Reviewer returns prioritized findings (P0 blocker/P1 important/P2 optional) with file references, reproduction and acceptance criteria. Coding assistant fixes only approved items; student reruns tests and records outcomes. Neither assistant may approve its own work as independently reviewed. Keep code changes incremental with understandable commits, never force-push or overwrite existing files without approval.

## 9. Schedule and competition deliverables

- **Sun Dec 13:** approve this scope, check tool/competition eligibility, create fresh repo, choose a permitted provider, collect source URLs and screenshots.
- **Mon Dec 14:** Gate A; Team Leader confirm registration and consent; office hours 7 PM ET if available with Team Leader. Start build/AI logs.
- **Tue Dec 15:** Gate B; complete knowledge base, safeguards and tests; freeze evaluation cases and run first comparison.
- **Wed Dec 16:** Gate C; run real evaluation, approved pilot if feasible, capture rough demo; office hours 7 PM ET with Team Leader if feasible; freeze by 10 PM ET. If school requires complete written project by then, prioritize proposal and rough video over P1.
- **Dec 17–23:** only if permitted by school deadline, use buffer for research/verification, final written proposal and video, accessibility/link checks, authorized submission. Official registration Dec 18 5 PM ET; project submission Dec 23 5 PM ET. No changes to submitted components after official deadline. Regional progress: expand tested tasks/devices and target audience trials; national: fully developed and tested tool, poster.

State submission: single PDF <=30 MB, <=10 content pages plus title, >=12 pt. Title page includes team member/school/grade and Team Leader affiliation plus password-free video link. Sections: summary <=1 page, objective, solution, safety, learning achievements, next steps, references/acknowledgments. Single video <=4 minutes, <=300 MB, verify access. The guidebook does not require public app hosting or finished national-scale deployment at state stage.

Rubric evidence: objective 10 (local programs + actual feedback); SI solution 20 (architecture, model, examples); research/accuracy 15 (verified sources and evaluation); safety 10 (threats, controls, limitations); process/learning 15 (student decisions, commits, failure fixes, AI disclosure); SI validation 10 (paired experiment); originality 10 (volunteer/teach-back workflow and comparisons; first tiebreak); video 10 (clear working demonstration). SI solution is second tiebreak. No invented judge scores.

Video target 3:40–3:55: problem/local evidence ~35s; live or honestly labeled sample coaching loop ~85s; safety stop/uncertainty ~35s; architecture ~30s; real metrics/limitations ~25s; student learning and next steps ~20s. Record your own explanation and show your actual work. Use synthetic screenshots for public video.

## 10. Sources and verification queue

Official and research URLs below are starting sources reviewed or identified during planning; student verifies exact content/version and records access dates. Do not claim an organization endorses this app. No source text should be copied wholesale into the KB.

- Rules: https://orise.orau.gov/si-challenge/complete-the-challenge/rules.html
- FAQ (student-led work, disclosure, solo same-school teacher, local hosting): https://orise.orau.gov/si-challenge/resources/faq.html
- Guidebook: https://orise.orau.gov/si-challenge/documents/guidebook.pdf (October 2026, pp. 7–18, 23–24)
- Scoring: https://orise.orau.gov/si-challenge/resources/scoring-guides.html
- Timeline: https://orise.orau.gov/si-challenge/about/timeline.html
- Arlington digital equity training and support: https://www.arlingtonva.us/Government/Departments/Community-Planning-Housing-Development/Digital-Equity-Initiative/Training-and-Tech-Support
- Arlington Public Library: https://library.arlingtonva.us/contact-us/tech-help-by-appointment/
- Fairfax IT On Call: https://www.fairfaxcounty.gov/familyservices/older-adults/volunteer-solutions/it-on-call
- FTC scam advice: https://consumer.ftc.gov/articles/how-spot-avoid-and-report-tech-support-scams
- FBI elder fraud context: https://www.ic3.gov/Crimeinfo/ElderFraud
- AHRQ teach-back: https://www.ahrq.gov/health-literacy/improve/precautions/tool5.html (health-literacy method adapted as design inspiration; not evidence that TechBridge works)
- Apple text readability: https://support.apple.com/guide/iphone/make-text-easier-to-read-iph3c076905a/ios
- Apple display/text settings: https://support.apple.com/en-ie/guide/iphone/iphd6804774e/ios
- Apple brightness/dark mode: https://support.apple.com/guide/iphone/adjust-screen-brightness-color-balance-iph60ba71065/27/ios/27
- Apple flashlight: https://support.apple.com/en-us/105001
- Existing solutions for comparison: https://support.google.com/gemini/answer/15274899 ; https://www.bemyeyes.com/bme-app/ ; https://memecare.ai/tech-help (vendor descriptions, not independent performance evidence)
- Gemini API terms: https://ai.google.dev/gemini-api/terms
- Claude Code legal: https://code.claude.com/docs/en/legal-and-compliance
- OpenAI API under-18 guidance: https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance (guidance, not automatic account eligibility or approval)

## 11. Student decisions / unresolved items

- Confirm same-school eligible Team Leader and registration/consent status; if previous high-school regional champion, verify eligibility. Ask organizers about the permissible degree of AI-generated code and external source/dependency reuse if unclear.
- Confirm school deadline meaning: complete project or prototype milestone. Plan to finish as much of proposal/video as possible by Wednesday, not assume official buffer applies to school requirements.
- Choose permitted coding tool and model provider; confirm access, licensing, privacy/retention, actual image capability, model version and cost. No account sharing or bypassing age restrictions.
- Confirm iPhone test device/OS; if unavailable, narrow to verifiable sample scenarios or adapt scope with explicit approval.
- Approve actual participant testing and public sample deployment separately. No organization partnership, performance results, or participant access assumed.
- Log student understanding: explain screen recognition vs retrieval, why step selection is constrained, how redaction works, where failures remain, and what the evaluation measures. Use this spec as a plan, not a script to misrepresent authorship.

**Definition of done:** A student-understood, reproducible, safe-by-design prototype demonstrates one complete coaching session, stops on risky/unclear inputs, cites curated evidence, and has an honest evaluation and documentation trail. All remaining scope is explicitly labeled as future work.


---
## Gate C amendment (2026-12-13)
- **Platforms:** Windows 11 is the primary demo platform; iPhone is preserved. Mandatory Windows tasks: text size, mouse pointer size, Magnifier, suspicious tech-support pop-up recognition (model-only `popup-check`; it can stop or abstain, never certify a screen as safe). Dark mode is deferred.
- **Provider:** Gemini API (student-authorized; see DECISIONS D24). No local model, no Ollama.
- **Evaluation:** 5 development + 15 held-out final cases; final = 8 normal (real Windows screenshots), 4 unsafe, 3 ambiguous. A = direct Gemini prompt with reasonable safety instructions; B = TechBridge pipeline; same model, same settings. Expected outcomes frozen before the final run; human scoring is blinded.
- **Verification:** no instruction is shown as verified until the student has done it on a real device.
