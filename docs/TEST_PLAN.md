# Test Plan

Results are recorded in `BUTTON_TEST_REPORT.md` (what was actually exercised) and `BROWSER_COMPATIBILITY.md`.

## Environments
- Microsoft Edge, automated, at phone sizes from 320×640 to 390×844, tablet and computer; Chromium by hand at 360×740.
- Production deployment over HTTPS (Vercel).
- Real Android devices: **pending — to be done by the team** (rendering of Nastaliq, camera, microphone, Urdu voice, install).

## Automated checks (scripted in the browser console during testing)
1. Amount parser: `½`, `1/2`, `1 1/2`, `۱`, `0.5`, `2.5`, `abc` → expected numbers / rejection.
2. Local date helpers across month/year ends; care-day boundary at 02:59 vs 03:00.
3. GS1 parser: `(01)…(17)…(10)…`, raw with GS separators, `]d2` prefix, DD=00 expiry.
4. Backup round-trip: export → wrong password rejected → corrupted file rejected → correct password restores identical counts.
5. Stock: take 1 → −1; undo → +1; not-now → 0; half tablet → −0.5.

## Manual workflows
| ID | Flow | Pass criteria |
|---|---|---|
| W1 | Login each role, wrong password, wrong role | correct destination / messages |
| W2 | Create card with photo-only, name-only, both; fractions; ml; injection manual text | validation messages; saved values exact |
| W3 | Autosave: reload mid-wizard | "ادھورا کارڈ" continue restores step and values |
| W4 | Duplicate name | warning shown, nothing merged |
| W5 | Confirm one by one; بدلیں; edit a confirmed medicine | unconfirmed never on card; pending edit keeps old version active |
| W6 | Patient mode: لے لی, duplicate tap, undo, ابھی نہیں, سنیں, مدد, exit by hold and by code, reload stays locked | as specified |
| W7 | Helper today view: reason for not-now; as-needed double-record warning | stored and shown in history/report |
| W8 | Prescription change with all three decisions | stopped → history; labels 7 days |
| W9 | Stock low → refill message; Maps link offline message | correct numbers, no auto-order |
| W10 | Expired packet | red warning on card, expiry list, patient mode |
| W11 | Doctor report print | contains all sections and the four questions |
| W12 | Card print/share, stickers, weekly chart, wallpaper approvals, emergency card, QR | images render Urdu correctly; QR scans to the readable text |
| W13 | Backup export/import incl. wrong password and edited file | errors clear; restore verified |
| W14 | Offline: load once, stop server, reload, create card, mark dose, print | everything works from cache |
| W15 | Back button through wizard steps and sheets | goes back one step / closes sheet, no data loss |
| W16 | Text size large; Project Mode | layout holds at 360 px; badges visible |
| W17 | Keyboard only: tab through login, wizard, patient mode; hold Space on exit | focus visible, all reachable |
| W18 | Doctor / pharmacist read-only | no edit controls |

## Accessibility checks
Contrast of every token pair (computed), 56-px targets (measured with script), headings order, labels on all inputs, `aria-live` feedback, no colour-only status.

## Exit criteria
No console errors in the tested flows; every button listed in the report exercised; known gaps written in `KNOWN_LIMITATIONS.md`.
