# Safety and Privacy

## Medical safety rules (enforced in the product)
| Rule | How the app enforces it |
|---|---|
| Never invent a medicine | Medicines exist only when a helper enters a photo or name. Demo data is labelled ڈیمو/DEMO everywhere and can be removed in one step. |
| Never invent a dosage | Dose fields start empty; no default, no suggestion chips pre-selected; parsing only re-displays what was typed ("یعنی: آدھی گولی"). |
| Never recommend a schedule | Periods and times are chosen by the helper; display windows used to pick "now" are never shown as times. |
| Never interpret prescription photos | Photos are stored and shown; no OCR or extraction. |
| Never diagnose | No symptom analysis; symptom notes are only listed. |
| No missed-dose advice | "ابھی نہیں" shows only "ڈاکٹر یا فارماسسٹ سے پوچھیں۔"; earlier unrecorded doses are shown as facts, never as "take now". |
| No interaction checks | Not implemented by design. |
| Barcode ≠ authenticity | Scan results need manual confirmation and are labelled "بار کوڈ سے دوا کے اصلی ہونے کی تصدیق نہیں ہوتی"; a link to DRAP and a mention of the government's Mehfooz Dawa app. |
| No stop/restart/substitute advice | Prescription change requires the helper to classify each medicine; the app never pre-selects. |
| Ramadan | Only labels; schedules never change; banner tells to confirm with the doctor. |
| BP/sugar | Values listed with date/time; no colours, ranges or "normal" labels. |
| No success claims | No adherence scores, streaks or "improvement" statements. |
| No invented people | No fake doctors, pharmacies, reviews or statistics. Pharmacy search uses Google Maps. |

Expiry: an expired packet shows a red warning and "فارماسسٹ سے پوچھیں۔". An unexpired packet is never called "safe".

## Privacy
- **Local by default.** All data lives in IndexedDB on the phone. No online accounts, cloud, analytics, ads or third-party scripts.
- **Network.** The app requests only its own files. External sites open only when the user taps a link (WhatsApp, Google Maps, DRAP).
- **Sharing needs explicit action.** Every share/print shows a preview first; the app never claims a message was sent. The card cannot be printed or shared while a medicine is unconfirmed or its instruction is being changed.
- **QR card.** Only approved medicine instructions; no patient name, photo or audio; the screen explains that anyone can read a QR code.
- **Wallpaper.** No patient name; only medicines and fields the helper ticks.
- **Backups.** Always password-protected: PBKDF2-SHA-256 (310 000 iterations, random salt) → AES-GCM-256 (random IV) — authenticated, so tampering or a wrong password is detected. The password is never stored. Import validates format, version and record shapes before anything is written, and restores in one transaction.
- **Deletion.** Deleting a patient or all data needs a typed confirmation and explains it cannot be undone.

## About the login
The login (requested by the team) runs only on the phone. Account emails and salted password hashes are in the public JavaScript, so anyone can read them. It decides which mode opens; **it does not protect data**. Anyone holding the unlocked phone can see the data. Settings explains this and recommends the phone's own screen lock.

## Shared-device notes (shown in Settings → یہ معلومات کون دیکھ سکتا ہے؟)
- Other people using the same phone/browser can open the app.
- Clearing browser data or uninstalling the browser deletes the records — take backups.
- A different phone does not receive updates automatically; share handover summaries.

## Content Security Policy
`default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`.
