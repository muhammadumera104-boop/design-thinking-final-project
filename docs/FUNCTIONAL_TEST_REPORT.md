# Functional test report, 25 December 2026

Automated in Microsoft Edge and Chromium on Windows 11 with sample data. **109 checks, all passed in Edge** at the end. After the role login was rebuilt the same groups and a new one ran again in Chromium: **171 checks, all passed**. Earlier runs found mistakes; they were corrected and everything was run again.

| Group | Checks | What was done |
|---|---|---|
| Role logins and menus | 61 | Four doors, sample accounts, refusal of another role's account, own home and menu, pages of other roles refused, sample patient, log out |
| First page, login, language | 20 | Sample card, wrong password, going on to "Create" after login, three languages and direction, reload, back, log out |
| Creating and editing | 23 | Empty fields refused, photo from a file, name in other letters, every step, inactive until confirmed, edit needs confirmation, kept after reload |
| Doses and patient screen | 13 | Record, undo, first guidance, four buttons only, stays after reopening, cannot be left by a link, 3-second hold, exit by number |
| Print, WhatsApp, voice, backup | 13 | Print call, question before sharing, English voice, pause and stop, encrypted file, wrong password, restore |
| Old records and Project Mode | 4 | Records without the new field open, show and save unchanged |
| Public pages | 37 | Three languages at 360, 768 and 1440 px without sideways scrolling |

Also:
- **All 40 routes** opened in English (390, 768, 1366), Urdu (375, 390, 1440) and Roman Urdu (360): no errors, overflow, cut buttons, small targets or left-over Urdu.
- **Offline:** loaded once, connection cut, page reloaded, eight screens opened. All worked.
- Doctor, pharmacist, patient and admin start pages opened without errors.

## Found and corrected
Settings did not open (missing import) · voice player was covered by messages and sheets · Roman Urdu top bar was 6 px too wide at 360 px · Urdu headline lines touched · Urdu patient photo too small · English card needed two pages.

## Not tested
Real phones, real microphone and camera, a real Urdu voice, a real printer, sending through WhatsApp itself, Firefox and Safari. In the print and share tests the system dialog was replaced by a stand-in.
