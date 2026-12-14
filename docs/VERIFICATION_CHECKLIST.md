# Verifying instructions on a real iPhone

A step may be marked `verified` in `content/steps.json` only after YOU have done all of this. Until then it stays `draft`, and **live providers cannot use it** (the app refuses).

For each step:
1. On your test iPhone, start from the screen in `expectedScreen` and do exactly what `instruction` says.
2. Confirm the next screen matches `nextScreenStateId` and that the words in `requiredLabels` really appear on screen.
3. Read the Apple page named by `sourceId` and check it agrees. Record the access date in `content/sources.json` (`reviewedDate`) and put the iOS version in `versionNotes`.
4. In `content/steps.json` set `status: "verified"`, `osVerified` (e.g. the iOS version number), `deviceVerified` (the iPhone model), `verifiedDate` (YYYY-MM-DD).
5. Run `npm test`. The content schema rejects a verified step with a missing field.

Things the draft text could get wrong (check each):
- bold-text-02: does iOS show a restart message when Bold Text changes? Add what you see to `volunteerNote`.
- flashlight-01: gesture differs on iPhones with a Home button.
- text-size-03 / brightness-02: where the sliders sit on your iOS version.
- dark-mode-02: label text for the Light/Dark choices on your version.
- Screen-state labels used by the model prompt must match what is visible on YOUR screens.

Current counts: **0 verified, 12 draft.**
