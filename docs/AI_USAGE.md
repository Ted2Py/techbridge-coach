# AI usage disclosure

| Tool | Model | Used for | Student review |
|---|---|---|---|
| Claude Code (Claude desktop app) | Claude Sonnet 5.5 | Spec review, architecture proposal, scaffold, all Gate A code, tests, and these docs | Pending: the student has not yet reviewed or explained the code |
| ChatGPT | n/a | Independent reviewer: reviewed the Gate A handoff (conditional pass); Gate B handoff pending | Findings applied in Gate B (see AUDIT_B1.md) |

**Eligibility note:** the student must confirm with a parent and the Team Leader that this tool's terms and the competition's AI-assistance rules permit this use, and record the answer here: **Student reported on 2026-12-13 (in chat) that this use is confirmed as permitted.** Who confirmed it (parent/Team Leader) and any written evidence: `__________` (student to fill in).

**Runtime SI:** none has run. The only provider exercised is the fixture provider, which is hand-written canned data, not a model.

**Authorship:** Gate A code was written by the AI assistant. The student should read each file, be able to explain `lib/coach.ts`, `lib/image.ts` and the redaction flow, and record their own changes and decisions in BUILD_LOG.md.

**Gate B update (2026-12-13):**
- Claude Code (Sonnet 5.5) wrote the Gate B code, tests, sample drawings, evaluation cases and docs. Student review still pending.
- The student states that using the coding assistant is permitted. Gate A recorded this; evidence of who confirmed it is still blank above.
- **Gemini:** the student prefers Gemini. Google's API terms (fetched 2026-12-13) require users to be 18+ and bar apps likely accessed by under-18s, with no stated exception. The student's confirmation covered the *coding assistant*, not the Gemini API. The Gemini provider exists in code but is blocked by configuration, and no Gemini request has been made. Do not put a key in `.env.local` until the question is settled with a parent/Team Leader and the terms.
- **Runtime SI so far: none.** All results shown anywhere are from the fixture simulation or from test doubles in automated tests.
- Dependencies added: `@google/genai`, `@playwright/test`, `@axe-core/playwright`.

**Gate C update (2026-12-13):**
- Claude Code (Sonnet 5.5) wrote the Windows tasks, platform plumbing, UI changes, tests, evaluation tooling and docs. ChatGPT is the independent reviewer through the GitHub repo.
- **Gemini authorization:** the student stated in chat that "Gemini API access is authorized under the applicable terms." The assistant did not verify this. Google's terms (fetched 2026-12-13) say 18+. Who authorized it and the evidence: `__________` (student to fill in).
- **Student has personally verified so far:** nothing. No Windows step has been run on a real PC, no real Windows screenshot has been captured, and no live model result exists yet. Update this line as you do each.
- **Runtime SI so far:** none until the first smoke test is run. Sample mode is a simulation and must never be described as AI output.
- What the student should be able to explain: why the model never writes user-facing text, the final guide gate, why risk beats coaching, why popup-check can never say "safe", how the blinded scoring works.

**2026-12-14:** Student personally verified the 10 Windows steps on their PC (Windows 11 26H2) and reviewed the 4 Microsoft sources. First live Gemini calls ran (gemini-3.8-flash) on synthetic drawings; real Windows screenshots have not been captured yet.
