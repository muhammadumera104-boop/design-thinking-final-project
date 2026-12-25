# Data Model (IndexedDB `dawai-card`, schema v1)

All ids are random UUIDs. Dates are local `YYYY-MM-DD`; times `HH:MM`; timestamps epoch ms.

## Stores
| Store | Key | Indexes | Holds |
|---|---|---|---|
| `settings` | `key` | — | text size, project mode, helper names, active patient, patient-mode lock, reminder prefs, last backup, last time zone |
| `patients` | `id` | — | profile + emergency info + Ramadan labels |
| `medicines` | `id` | `patientId` | medicine, schedule, versions, packets, approvals |
| `doses` | `id` | `patientId`, `medicineId`, `patientDate` [patientId, date] | every record (taken / not now / missed reason) incl. undone ones |
| `stock` | `id` | `medicineId` | append-only quantity ledger |
| `prescriptions` | `id` | `patientId` | prescription events and decisions |
| `readings` | `id` | `patientId` | BP and sugar |
| `symptoms` | `id` | `patientId` | symptom notes |
| `blobs` | `id` | — | photos and audio (Blob + mime) |
| `drafts` | `key` | — | autosaved wizard / prescription forms |
| `teamAudio` | `clipId` | — | admin-recorded team clips (+ verified flag) |

## Patient
```js
{ id, name, photoId, createdAt, updatedAt, isDemo,
  emergency: { familyName, familyPhone, contactName, contactPhone, bloodGroup, allergies, notes },
  nextAppointment,            // 'YYYY-MM-DD' or ''
  ramadan: { on, sehri: 'سحری', iftar: 'افطار' } }
```

## Medicine
```js
{ id, patientId, status: 'draft'|'active'|'stopped', isDemo,
  name, type: 'tablet'|'capsule'|'syrup'|'drops'|'inhaler'|'ointment'|'injection',
  photos: { box, blister, pill },          // blob ids
  gtin,
  schedule: {
    mode: 'scheduled'|'asneeded',
    slots: { morning|noon|evening|night: { on, amount, unit, text, time } },
    asneeded: { amount, unit, text, when },
    freq: 'daily'|'weekdays', weekdays: [0..6],
    start, end, ongoing },
  food: 'before'|'after'|'none',
  audio: { blobId, lang, mime },
  details: { prescriptionPhotoId, doctorName, prescriptionDate, purpose, purposeOther,
             instructions, storage, storageOther, warnings },
  packages: [{ id, qty, unit, batch, expiry, gtin, addedAt }],
  validFrom,                                // current version effective date
  history: [{ validFrom, validTo, snapshot: { name, type, schedule, food, instructions } }],
                                            // only when the instruction itself changed, not for a new photo or voice
  label: { kind: 'new'|'changed', at },      // shown 7 days
  pending: null | { …edited fields },       // edit waiting for confirmation
  confirmedAt, stoppedAt, stopNote, createdAt, updatedAt,
  share: { wallpaper: { on, photo, name }, qr: { on } }, // all off until the helper ticks them
  ramadanMeal: { morning|noon|evening|night: ''|'sehri'|'iftar' } }
```
`amount` is a number (0.5, 1.5, 5) or `null` when `unit === 'manual'` and `text` carries the instruction.

## Dose record
```js
{ id, patientId, medicineId, date /* care day */, slot: 'morning'|'noon'|'evening'|'night'|'asneeded',
  status: 'taken'|'notnow'|'missed', reason: ''|'forgot'|'refused'|'unwell'|'out'|'other', reasonText,
  amount, unit, at, atDate, atTime, tz, by,
  undone: false, undoneAt, undoneBy, replacedBy /* the record that corrected this one */ }
```
Slot status = any non-undone `taken` → taken; else latest non-undone `notnow`/`missed`; else pending (today) / unrecorded (past).

## Stock ledger entry
```js
{ id, medicineId, patientId, type: 'package'|'dose'|'undo'|'adjust', qty /* signed */, at, doseId, packageId, note, by }
```
Remaining = Σ qty. Used = −Σ(dose) − Σ(undo). Undo adds a reversing entry; "not now" adds nothing.

## Prescription
```js
{ id, patientId, date, doctorName, photoId, createdAt, by,
  decisions: [{ medicineId, name, decision: 'continue'|'changed'|'stopped' }], addedMedicineIds: [] }
```

## Reading / symptom
```js
{ id, patientId, kind: 'bp'|'sugar', systolic, diastolic, pulse, value, unit: 'mg/dL'|'mmol/L', context, at, date, time, note, by }
{ id, patientId, text, at, date, time, by }
```

## Backup file (`dawai-card-backup-YYYY-MM-DD.json`)
```js
{ format: 'dawai-card-backup', version: 1, createdAt, encrypted: true,
  cipher: 'AES-GCM', kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: 310000, salt },
  iv, compressed: 'gzip'|null, data /* base64 ciphertext */ }
// decrypted payload:
{ format: 'dawai-card-data', schema: 1, exportedAt, app, counts: {store: n}, stores: { patients: [...], ..., blobs: [{ id, mime, b64 }] } }
```

## Migrations
`openDB()` handles `oldVersion` with fall-through cases. v1 creates everything. A backup with a newer `schema` is refused; older ones are upgraded record-by-record before restore.
