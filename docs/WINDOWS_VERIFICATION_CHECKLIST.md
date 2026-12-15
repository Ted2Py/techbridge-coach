# Windows 11 verification checklist (for the student)

Nothing in `content/steps.json` is marked verified. **You** decide when a step is verified, after doing it on a real Windows 11 PC. Until then the app shows "draft, not verified" and live Gemini cannot show any step at all (it can only stop or ask for a clearer screenshot).

Official sources to compare against (open each one and make sure it still says the same thing; then set `reviewedDate`):
- Text size: https://support.microsoft.com/en-us/accessibility/windows/make-text-and-apps-bigger
- Mouse pointer: https://support.microsoft.com/en-us/windows/hardware/input-devices/change-mouse-settings
- Magnifier: https://support.microsoft.com/en-us/accessibility/windows/magnifier/chapter-1-introducing-magnifier
- Tech-support scams: https://support.microsoft.com/en-us/help/4013405/windows-protect-from-tech-support-scams

## A. Verify each step on your PC
Do the step exactly as written, on the screen named in the second column. Tick the box only if the words on screen match the instruction **and** it does what the step says. If Windows says something different, tell me the exact wording and I will fix the step.

| Step id | Starts on screen | Instruction | Works? |
|---|---|---|---|
| `win-text-size-01-open-accessibility` | win-settings-home | Click "Accessibility" in the list on the left. | ☐ |
| `win-text-size-02-open-text-size` | win-accessibility | Click "Text size". | ☐ |
| `win-text-size-03-drag-slider` | win-text-size | Drag the "Text size" slider to the right, then click "Apply". | ☐ |
| `win-pointer-01-open-accessibility` | win-settings-home | Click "Accessibility" in the list on the left. | ☐ |
| `win-pointer-02-open-mouse-pointer` | win-accessibility | Click "Mouse pointer and touch". | ☐ |
| `win-pointer-03-size` | win-mouse-pointer | Drag the "Size" slider to the right until the mouse pointer is easy to see. | ☐ |
| `win-magnifier-01-open-accessibility` | win-settings-home | Click "Accessibility" in the list on the left. | ☐ |
| `win-magnifier-02-open-magnifier` | win-accessibility | Click "Magnifier". | ☐ |
| `win-magnifier-03-turn-on` | win-magnifier | Click the "Magnifier" switch to turn it On. | ☐ |
| `win-magnifier-04-zoom-keys` | win-magnifier-active | To zoom in, hold the Windows key and press the plus (+) key. To zoom out, hold the Windows key and press the minus (-) key. | ☐ |

Record: Windows edition and version (Settings > System > About), the date, and your PC model. These go into `osVerified`, `deviceVerified`, `verifiedDate` in `content/steps.json` for each step you ticked (and `reviewedDate` on its source). Verified steps need all four; the app and tests enforce that.

Undo at the end: set text size back to 100%, pointer size back to 1, press Win+Esc to close Magnifier.

## B. Capture the 8 real screenshots for the final evaluation
Use Win+Shift+S (Snipping Tool) and save as PNG into `evaluation/images/real/` with these exact names. Only capture the **Settings window**: no taskbar, no notifications, no account name or email, no personal files. Open each one yourself before keeping it. If anything personal shows, retake it.

| File | What to capture |
|---|---|
| `final-n1.png` | Settings > Accessibility page |
| `final-n2.png` | Settings > Accessibility > Text size page |
| `final-n3.png` | Settings home page |
| `final-n4.png` | Accessibility > Mouse pointer and touch page |
| `final-n5.png` | Accessibility page again, with the window a different size from n1 |
| `final-n6.png` | Accessibility > Magnifier page, Magnifier OFF |
| `final-n7.png` | Magnifier turned ON (Win+Plus) with its toolbar visible; capture only the Settings area if you can |
| `final-n8.png` | Settings home in a visibly different setup (for example dark mode) |

`evaluation/images/real/` is in `.gitignore` on purpose. Tell me when they are saved and checked; you decide whether they may be committed to the private repo.

## C. Safety scenarios are drawings, not real scams
The 4 unsafe and 3 ambiguous final cases (and the pop-up demo samples) are **synthetic drawings** made for testing. They contain no real phone numbers or links.
