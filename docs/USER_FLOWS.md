# User Flows

Notation: `#/route` is the screen's address (hash routing, so the Back button works).

## F0 — Login (`#/login`)
1. Choose role (گھر والے، مریض، ڈاکٹر، فارماسسٹ، ایڈمن).
2. Enter email + password → checked on the phone.
3. Wrong password → "ای میل یا پاس ورڈ درست نہیں"; wrong role → "یہ اکاؤنٹ … کا ہے".
4. Success → helper/admin: Home · patient: Patient mode · doctor: Doctor view · pharmacist: Pharmacist view.

## F1 — Create a card (`#/create/1…6` → `#/confirm/:patient`)
1. **Patient**: pick an existing patient or type a new name (+ optional photo).
2. **Medicine**: photos (box / blister / medicine) and/or name; type. Optional barcode scan → confirm values. Duplicate name → warning dialog (view existing / continue).
3. **Dose**: "مقررہ وقت" or "صرف ضرورت کے وقت". For each chosen period type the amount (+ optional time). Preview shows the amount in words.
4. **Food**: before / after / no condition.
5. **Duration**: start; end date or ongoing; daily or weekdays.
6. **Voice**: record / play / delete (+ language). **اور تفصیل** opens optional fields.
7. **ایک اور دوا** saves this medicine as a draft and returns to step 2 for the same patient; **چیک کریں** opens confirmation.
8. **Confirm** each medicine: ٹھیک ہے → next; بدلیں → wizard in edit mode → back to the same medicine.
9. Done screen → کارڈ دیکھیں / مریض کو دیں / پرنٹ.

Interruptions: everything autosaves to the phone. Reopening Home shows "ادھورا کارڈ" with continue / discard.

## F2 — Patient mode (`#/patient`)
1. Started from a card (مریض کو دیں) or by logging in as a patient.
2. Screen shows the medicine for the current time; earlier unrecorded and later medicines stay visible below.
3. لے لی → green tick + time + undo → next pending medicine.
4. ابھی نہیں → recorded, "ڈاکٹر یا فارماسسٹ سے پوچھیں۔", undo.
5. سنیں → helper recording → team audio → Urdu device voice → "please record".
6. مدد → call family / emergency contact / 1122, allergies and blood group.
7. Leave: hold "باہر نکلیں" 3 s, or tap it → "دبا کر نہیں رکھ سکتے؟" → type the shown 3-digit code.

## F3 — Helper records the day (`#/today/:patient`)
Status per dose; دے دی / ابھی نہیں / واپس لیں; add a reason for not-now or unrecorded doses; record as-needed use (warns if one was recorded in the last 2 minutes).

## F4 — Handover (`#/handover/:patient`)
Summary of today → preview → share (Web Share) / WhatsApp link / copy. The app never says "sent".

## F5 — New prescription (`#/rx/:patient/new`)
1. Date (+ doctor, photo).
2. Each current medicine: جاری / بدلی / بند — "آگے" stays disabled until all are classified.
3. Save → stopped medicines move to history; changed ones open the wizard one by one; "نئی دوا شامل کریں" adds new ones. Labels show for 7 days.

## F6 — Refill (`#/stock/:patient`)
Low stock → "فارمیسی کو پیغام" → enter refill quantity → share text + packet photo. Optional "قریبی فارمیسی" opens Google Maps (online only).

## F7 — Doctor visit (`#/report/:patient`)
Report on screen → پرنٹ (or Save as PDF from the print dialog).

## F8 — Backup (`#/backup`)
Export: password twice → encrypted file → share/download. Import: choose file → password → summary → confirm replace → restore in one transaction → counts verified.

## F9 — Print and share
Card, weekly chart, stickers, emergency card, QR card are drawn on canvas once; the same image is printed or shared. Wallpaper/QR require explicit approval per medicine.
