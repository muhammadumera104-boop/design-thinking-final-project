# Design principles map

Which of the seven principles each screen shows, and where to see it. Turn on **سیٹنگ → پروجیکٹ موڈ** to see the same principles as purple labels on the real screens, for example for screenshots.

| No. | Principle | In the app | What it means here |
|---|---|---|---|
| 1 | Visibility | نمایاں | The current medicine, its dose and the next step are the biggest things on the screen |
| 2 | Feedback | فوری جواب | Every press gives a sign at once: green tick, message, sound |
| 3 | Affordance | صاف اشارہ | Buttons look raised, move when pressed, and have an icon and a word |
| 4 | Consistency | یکسانیت | One colour, icon, name and position for each time of day, everywhere |
| 5 | Simplicity | سادگی | One task per screen; extra details stay closed until asked for |
| 6 | Error prevention | غلطی سے بچاؤ | Checks, confirmation, undo, and history that is never overwritten |
| 7 | Accessibility | سب کے لیے آسان | Large Urdu text, voice, contrast, keyboard and screen reader |

## Used on every screen

- **1, 4:** The same bottom bar with three choices; **کارڈ بنائیں** is always the largest and in the middle.
- **7:** The speaker button is always at the top left and explains the screen in simple Urdu.
- **3:** Main buttons are at least 56 px high, with a visible edge that sinks when pressed.
- **7:** Body text is 20 px, or 24 px in the large size. Every control has a name for screen readers and a visible focus ring.
- **4:** صبح #FFC93C, دوپہر #FF8C2B, شام #B02E74, رات #1D2B64, always with the same icon and word, never colour alone.

## Screen by screen

| Screen | Principles | Where to see it |
|---|---|---|
| Login | 5, 2, 6 | Two fields and one button; a wrong password gets a clear message; the eye button shows what was typed |
| Home | 1, 5, 4 | What is due now comes first; problem, solution and three drawn steps; the sample card is marked DEMO |
| کارڈ بنائیں, steps 1–6 | 1, 5, 6 | Step numbers show the progress; one question per screen; no amount is ever filled in; the form is saved while typing |
| Medicine photo and type | 3, 7 | Large picture tiles with an icon for each of the seven types |
| Dose | 4, 6 | The four times in their fixed colours; the app repeats the typed amount in words ("یعنی: آدھی گولی"); unusual amounts are asked about |
| Audio | 2, 7 | Red dot and seconds while recording; listen, record again, remove |
| Duplicate warning | 6 | Same or similar names raise a question; nothing is merged |
| Confirmation | 6, 1, 3 | One medicine at a time, compared with the prescription; for a change, "before ← now"; only two large answers |
| My cards | 1, 3 | How many medicines are recorded today, and what still needs confirming |
| Patient card | 1, 4, 3 | Morning to night; packet photo, large dose, food; four equal actions; as-needed medicines are separate with their last use |
| Print, WhatsApp | 4, 6 | The same picture for both; not made while a medicine is unconfirmed; asks before sharing |
| Today (helper) | 1, 2, 6 | "4 میں سے 3"; given, pending and unrecorded are separate; every record can be taken back |
| Patient screen | 5, 1, 7 | One medicine and four buttons; the next one is announced; nothing else to get lost in |
| لے لی | 2, 6 | Green tick and sound; a second press is refused; واپس کریں |
| ابھی نہیں | 6, 5 | Four simple reasons; "ڈاکٹر یا فارماسسٹ سے پوچھیں۔"; no advice |
| Leaving the patient screen | 6, 7 | Hold for 3 seconds; a second way with a number for people who cannot hold |
| Missed records | 1, 6 | Open doses by day; a correction asks for the real time |
| Handover | 1, 5 | Given, pending and why, as one short message |
| Reminders and calendar | 6, 1 | Says openly that a website cannot guarantee an alarm |
| Learning test | 2, 4, 7 | Three picture questions; after a wrong answer the right photo is marked and read aloud |
| Ramadan labels | 6 | Only labels; the schedule does not change; tells the family to ask the doctor |
| Expiry | 1, 6 | Red with icon and words: "فارماسسٹ سے پوچھیں۔"; a valid date is not called safe |
| Stock and refill | 1, 6 | What is left and for about how many days; the ledger explains every number |
| Barcode | 6, 3 | The scan button is shown only if it works; the result must be confirmed; never "genuine" |
| Where to verify | 6, 5 | Official sources only |
| New prescription | 6, 1 | Every old medicine must be marked جاری، بدلی or بند by the helper |
| Prescription history, stopped medicines | 6 | Old instructions and stopped medicines stay in a separate list |
| Doctor's report | 1, 5 | Short tables and four questions with room for answers; numbers without a judgement |
| Blood pressure, sugar, symptoms | 6 | Unlikely numbers are asked about, never called good or bad |
| Weekly chart | 4, 1 | The same colours and icons in a table; a blank version to tick by hand |
| Stickers, wallpaper, QR | 4, 6 | The same look; only medicines the helper ticked on wallpaper and QR, no patient name |
| Emergency | 1, 3 | A red 1122 button first, then contacts and only the facts that were typed |
| Backup | 6, 2 | Password, check before restoring, confirmation, and a count of what came back |
| Settings | 7, 5 | Two text sizes, Project Mode, storage |
| Doctor and pharmacist pages | 5, 6 | Read only: no button that changes data |
| Empty screens | 1, 5 | Say what is missing and offer the next step |
