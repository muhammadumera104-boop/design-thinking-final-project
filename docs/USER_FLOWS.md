# User Flows

Notation: `#/route` is the screen's address (hash routing, so the Back button works).

## F0 — Who are you, and login (`#/login` → `#/login/:role`)
1. The first page and `#/login` show four doors: I look after a patient, I take the medicine, I am a doctor, I am a pharmacist. The project team has a small link below.
2. The role's login shows what opens afterwards. One press on a sample account fills in the email and password (not for admin).
3. Wrong email or password → a clear message. An account of another role is refused, with a button to the right login.
4. Success → helper `#/home` · patient `#/patient` · doctor `#/doctor` · pharmacist `#/pharmacist` · admin `#/admin`. Each has its own menu; pages of other roles do not open.
5. Every home begins with one thing to do now. A doctor, pharmacist or patient on a device without a card can open the sample patient.

## F1 — Create a card (`#/create/1…6` → `#/confirm/:patient`)
1. **Patient**: pick an existing patient or type a new name (+ optional photo).
2. **Medicine**: photos (box / blister / medicine) and/or name; type. Same or similar name, or another strength of the same name → warning dialog (view existing / continue). Barcode numbers belong to a packet and are added on the barcode page.
3. **Dose**: "مقررہ وقت" or "صرف ضرورت کے وقت". For each chosen period type the amount (+ optional time). Preview shows the amount in words.
4. **Food**: before / after / no condition.
5. **Duration**: start; end date or ongoing; daily or weekdays.
6. **Voice**: record / play / delete (+ language). **اور تفصیل** opens optional fields.
7. **ایک اور دوا** saves this medicine as a draft and returns to step 2 for the same patient; **چیک کریں** opens confirmation.
8. **Confirm** each medicine: ٹھیک ہے → next; بدلیں → wizard in edit mode → back to the same medicine.
9. Done screen → کارڈ دیکھیں / مریض کو دیں / ایک اور دوا.

Interruptions: everything autosaves to the phone. Reopening کارڈ بنائیں says "ادھورا کارڈ موجود ہے" and continues, or starts over with نیا شروع کریں.

## F2 — Patient mode (`#/patient`)
1. Started from a card (مریض کو دیں) or by logging in as a patient.
2. Screen shows the medicine for the current time; earlier unrecorded and later medicines stay visible below.
3. لے لی → green tick + time + undo → next pending medicine.
4. ابھی نہیں → recorded, "ڈاکٹر یا فارماسسٹ سے پوچھیں۔", undo.
5. سنیں → helper recording → team audio → Urdu device voice → "please record".
6. مدد → call family / emergency contact / 1122, allergies and blood group.
7. Leave: hold "باہر نکلیں" 3 s, or tap it → "دبا کر نہیں رکھ سکتے؟" → type the shown 3-digit code.

## F3 — Helper records the day (`#/today/:patient`)
Status per dose; لے لی / لے لی تھی / نہیں لی / واپس کریں; a reason can be added for a dose that was not taken; a wrong "not taken" is corrected with دراصل لے لی تھی and the real time; record as-needed use (warns if one was recorded in the last 2 minutes).

## F4 — Handover (`#/handover/:patient`)
Summary of today → preview → share (Web Share) / WhatsApp link / copy. The app never says "sent".

## F5 — New prescription (`#/rx-new/:patient`)
1. Date (+ doctor, photo).
2. Each current medicine: جاری / بدلی / بند. The form cannot be saved until every medicine has an answer; nothing is chosen beforehand.
3. Save → stopped medicines move to history; changed ones open the wizard one by one; "نئی دوا شامل کریں" adds new ones. Labels show for 7 days.

## F6 — Refill (`#/stock/:patient`)
Low stock → "دوبارہ منگوائیں" → enter refill quantity → share text + packet photo. Optional "قریبی فارمیسی" opens Google Maps (online only).

## F7 — Doctor visit (`#/report/:patient`)
Report on screen → پرنٹ (or Save as PDF from the print dialog).

## F8 — Backup (`#/backup`)
Export: password twice → encrypted file → share/download. Import: choose file → password → summary → confirm replace → restore in one transaction → counts verified.

## F9 — Print and share
Card, weekly chart, stickers, emergency card, QR card are drawn on canvas once; the same image is printed or shared. The card itself is not made while a medicine is unconfirmed or its instruction is being changed; stickers, charts and pictures warn first. Wallpaper/QR require explicit approval per medicine.
