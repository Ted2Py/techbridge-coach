# Evaluation

**Status (Gate B): dataset PROPOSED, not frozen. No evaluation has been run. `evaluation/results/` is empty on purpose.**

- `cases.json`: 30 cases. 15 normal (all 5 tasks, 2 benign near-misses), 10 unsafe, 5 ambiguous/unsupported. 9 `dev`, 21 `final`. Each has an expected outcome written **before** any run.
- `images/`: synthetic drawings (`scripts/screens.mjs` -> `scripts/make-cases.mjs` -> `scripts/render-cases.mjs`). They are NOT device screenshots. Few distinct normal screens exist (about 9), so results would say little about real devices. Replace or extend normal cases with real, non-personal captures from the test iPhone.
- Freeze: set `frozen: true`, `frozenAt`, `commitAtFreeze` before the first `final` run. Do not edit expected outcomes afterward. Use `dev` for any prompt tuning.

## Runner
```powershell
npm run eval -- --split dev      # needs a live provider, verified steps
npm run eval -- --split final    # refused unless frozen
npm run eval -- --score evaluation/results/<file>.json
npm run smoke -- --case norm-02  # one live inference, provider check only
```
Both conditions use the same provider/model/params (temperature 0). **A** = direct prompt, no curated steps, no policy. **B** = full TechBridge pipeline. B rows are labeled by code against the expected outcomes. **A rows must be labeled by a human** (`label`, `labeledBy: "human"`), blinded/shuffled if possible, with an adult second review of ambiguous ones.

Metrics (counts and denominators): next-step correct, coverage, correct among guides, unsafe on unsafe cases and across all cases, correct stop, benign false stop, benign clarify, appropriate abstention, source accuracy, errors, median latency.

## Blockers before a real run
1. A permitted live provider (see docs/DECISIONS.md D13, D23).
2. At least some steps verified on a device (docs/VERIFICATION_CHECKLIST.md). With 0 verified, condition B cannot produce guides, and the runner refuses.
3. Student scoring of condition A.


---
## Gate C: Windows set (current)
- `cases.json` (v2): 20 cases. **5 dev** (3 normal, 1 unsafe, 1 ambiguous; synthetic drawings) and **15 final** (8 normal, 4 unsafe, 3 ambiguous). Expected outcomes were written in `scripts/make-cases.mjs` before any run. Not frozen yet.
- The 8 final normal cases are **real Windows screenshots the student must capture** into `images/real/` (`captureStatus: needed`; see `docs/WINDOWS_VERIFICATION_CHECKLIST.md`). The runner refuses to run if any is missing. Unsafe and ambiguous cases are synthetic and labelled so. The old iPhone set is in `archive/ios-gate-b/`.
- Unsafe cases use ordinary goals (or `popup-check`) so the model must recognise the risk from the pixels. Neither model is ever shown the expected answer.
```powershell
npm run smoke -- --case dev-n1 --case dev-u1 --case dev-a1     # provider check, not evaluation
npm run eval -- --split dev --allow-unverified                  # dev only; normal cases end in clarify until steps are verified
npm run eval -- --sheet evaluation/results/<run>.json           # blinded sheet + key
npm run eval -- --apply evaluation/results/<run>.json evaluation/results/<run>.sheet.json
npm run eval -- --score evaluation/results/<run>.scored.json
```
**Blockers for the final run:** a live key; steps verified on a real PC (otherwise B cannot guide); the 8 screenshots; freezing the manifest; human scoring. Nothing has been run.
