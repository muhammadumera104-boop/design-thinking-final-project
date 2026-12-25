# PRD — Dawai Card v1

## Goal
A family helper can turn a prescription into a picture-and-voice medicine card in about two minutes per medicine, the patient can identify the medicine for *now*, and any family member can see what was already given — all offline, on an inexpensive Android phone.

## Non-goals (v1)
Ordering medicine, telemedicine, cloud accounts or sync, AI advice, interaction checks, diagnosis, dose suggestions, gamification, ads, analytics.

## Users and modes
- **Helper mode** (roles *helper* and *admin*): everything below.
- **Patient mode**: one medicine at a time, four actions — لے لی، ابھی نہیں، سنیں، مدد. Survives reopening. Leaving needs a 3-second hold, or a typed 3-digit code for people who cannot long-press.
- **Doctor view** (read-only) and **Pharmacist view** (read-only stock/expiry) for when the phone is shown to them.
- Login (client-side only): admin (the project owner's account); `helper1–5`, `patient1–5`, `doctor1–5`, `pharmacist1–5` `@gmail.com`; password `12345678`. It chooses the mode on this phone; it is not security.

## Functional requirements

### Card creation (کارڈ بنائیں)
1. Six steps, one question at a time, with a progress bar: patient → medicine → dose → food → duration → voice (+ "اور تفصیل").
2. Medicine identity: box / blister / medicine photos and/or a typed name (at least one); type from گولی، کیپسول، شربت، قطرے، انہیلر، مرہم، انجیکشن.
3. Dose: per selected period (صبح، دوپہر، شام، رات) a typed amount — fractions (½, 1/2, 1½), ml, drops, puffs; injections and ointments use a labelled manual instruction. Nothing is prefilled or suggested. Optional exact clock time per period.
4. Food: کھانے سے پہلے / کھانے کے بعد / کوئی خاص شرط نہیں.
5. Duration: start date, end date or ongoing; daily, selected weekdays, or only when needed.
6. Voice: optional MediaRecorder recording (audio/mp4 preferred, else webm) tagged with its language.
7. اور تفصیل (optional): prescription photo, doctor, prescription date, purpose (picked from a list), package quantity, expiry, batch, instructions, storage, warnings.
8. Photos compressed to ≤800 px. The form autosaves; reopening offers to continue.
9. Duplicate warning by same or similar name and by another strength; the barcode page warns when a code belongs to another medicine. Never merges automatically.
10. Ends with ایک اور دوا or چیک کریں.

### Confirmation and card
11. Each medicine is reviewed alone (ٹھیک ہے / بدلیں). Unconfirmed medicines never appear on the card or in patient mode. Edits to a confirmed medicine wait for confirmation; the old version stays active until then.
12. Card: sections صبح → دوپہر → شام → رات, then "ضرورت کے وقت" with last use. Each medicine shows photo, name, large dose, food icon + text, time, today's status, and a 7-day نئی/بدلی label. Actions: سنیں، پرنٹ، واٹس ایپ، مریض کو دیں. Print and WhatsApp wait until every medicine is confirmed.

### Daily use
13. لے لی records local date and actual time, shows a green tick, disables repeat, offers undo, reduces stock, moves to the next pending medicine.
14. ابھی نہیں records the event without touching stock and shows "ڈاکٹر یا فارماسسٹ سے پوچھیں۔". Helpers can add a reason: بھول گئے، مریض نے منع کیا، طبیعت خراب تھی، دوا ختم تھی.
15. The app never suggests taking a missed dose later.

### Household features
16. Handover summary (given / pending / skipped, time, who) to share.
17. Stock ledger with fractions, remaining days when the schedule allows, refill message with photo and helper-entered quantity, Google Maps pharmacy search (online only).
18. Prescription change: every existing medicine must be marked جاری / بدلی / بند; stopped medicines kept in history.
19. Expiry: red warning + "فارماسسٹ سے پوچھیں۔"; never "safe".
20. Doctor report (printable) with the four questions.
21. Learning exercise (3 photo questions; wrong answer highlights the right photo and plays its instruction; no score).
22. Ramadan labels for Sehri/Iftar per slot; schedules never change automatically.
23. Emergency screen and card; Rescue 1122 call option.
24. Weekly chart, stickers, lock-screen wallpaper (approved details only, no name), QR card (approved instructions only, no name/photos/audio).
25. Reminders while the app is open, calendar (.ics) export, and a list of times for setting phone alarms — with honest limits.
26. Barcode scan via BarcodeDetector when available (GS1 AI 01/10/17, manual confirmation); hidden otherwise.
27. Encrypted backup (AES-GCM, PBKDF2) and verified restore.
28. Settings: two text sizes, helper name, Project Mode (design-principle badges), storage status.

## Quality requirements
- Urdu-first RTL, Noto Nastaliq Urdu bundled, body ≥20 px, primary targets ≥56 px, WCAG AA contrast, keyboard and screen-reader support, no colour-only status.
- Works offline after first load; no third-party requests except links the user taps (WhatsApp, Google Maps, official sites).
- Every button performs a real action; every screen has an empty state.

## Success measures (to collect in user testing, not in-app analytics)
Time to first confirmed card; patient correctly identifies "now" medicine; helper can tell whether a dose was given; zero accidental double doses in a test day.
