# Technical Architecture

## Stack
Plain HTML, CSS and JavaScript (ES modules). No npm, no build step, no backend. Any static HTTPS host works (Vercel used for the demo).

```
index.html        app shell, CSP, font preload
style.css         design tokens, components, print and project-mode styles
app.js            entry point: boot, login gate, routing, service-worker registration
sw.js             offline cache (versioned), notification clicks
manifest.json     PWA install data
js/               modules (below)
libraries/        qrcode-generator (MIT) — ES module copy
assets/fonts/     Noto Nastaliq Urdu (OFL) woff2, Arabic subset 400/700
assets/img/       demo packet illustrations (SVG)
audio/            manifest.json + team clips (see AUDIO_RECORDING_LIST.md)
icons/            PNG + SVG icons
tools/            dev server, icon generator, service worker stamp (not deployed)
docs/             product and test documents
```

**Why modules instead of one `app.js` file:** the prompt lists `app.js`; it remains the single entry point, but the code is split into small ES modules for readability and review. Browsers load them natively; nothing is compiled.

### Modules (`js/`)
| Module | Responsibility |
|---|---|
| `util.js`, `time.js` | safe HTML templating (auto-escaping), ids, amounts and fractions; local dates (never `toISOString`), care-day boundary (03:00), Urdu date and time text |
| `i18n.js`, `lang/en.js`, `lang/ro.js` | language of the screens, direction of the page, look-up of translations |
| `db.js`, `maintenance.js` | IndexedDB open + versioned migrations, transactions, quota errors; removal of photos and recordings nothing points to |
| `state.js`, `accounts.js` | session, settings, current patient; demo accounts with salted hashes, checked on the phone |
| `model.js`, `medcheck.js`, `carddata.js`, `demo.js` | patients, medicines (versions, pending edits), day plan, dose records, stock ledger, prescriptions; what is still missing in a medicine; the data of the drawn card; DEMO patient |
| `audio.js`, `media.js` | playback chain, Urdu voice check, recorder, list of team clips; photos and compression |
| `ui.js`, `icons.js`, `strings.js`, `keepform.js` | bars, messages, sheets, Project Mode badges; SVG icons; screen explanations; forms that survive an interruption |
| `canvas.js` | drawings: card, stickers, weekly chart, wallpaper, emergency card, QR card |
| `reminders.js`, `backup.js`, `zip.js` | reminders while open and `.ics` export; encrypted backup; ZIP of team recordings |
| `views/*.js` | screens grouped by area; barcode/GS1 reading is in `views/safety.js`, print and share rules in `views/actions.js` |

### Languages
- Urdu is written in the code itself. The Urdu text is also the key for the English and Roman Urdu word lists, so a missing translation shows Urdu and never an empty place.
- `tr('…')`, `` tr`…` `` and `` html`…` `` look texts up. Values stay outside the key: `` tr`${n} دن` `` is looked up as `{0} دن`.
- `i18n.js` reads the choice (`localStorage` key `dawai-lang`) before any other module draws something and sets `lang`, `dir` and `data-lang` on `<html>`. A change of language reloads the page on the same screen; half-filled forms come back through `keepform.js`.
- The app stores its own words (units, reasons, statuses) in Urdu or as keys and translates them only when they are shown. A change of language therefore changes no data, and a backup can be restored in any language.
- On left-to-right pages every typed text that contains Urdu is isolated (`iso()` or `<bdi>`). Without this, a name such as "گولی 500mg" could be pulled apart and the strength would stand next to another word.
- Everything that is spoken runs inside `inUrdu()` and ignores the chosen language.

### Routing
Hash routes (`#/card/abc`). Each step of the wizard and each sheet pushes a history entry, so the Android Back button behaves as expected. Guards: no session → login; patient-mode lock → `#/patient`; doctor/pharmacist → their read-only routes.

### Data storage
IndexedDB `dawai-card`, version 1 (see `DATA_MODEL.md`). Migrations run in `onupgradeneeded` with a `switch (oldVersion)` fall-through so later versions add stores/indexes without losing data. `navigator.storage.persist()` is requested after the first saved card; status shown in Settings. Quota errors surface as a clear Urdu message.

### Local time
All calendar dates are built from local `Date` getters (`YYYY-MM-DD`). A dose belongs to a **care day**; doses recorded between 00:00 and 02:59 count for the previous day's night. Records store the actual timestamp, local date/time and time-zone name. The app re-renders at the next local midnight and when it becomes visible again; a changed time zone is shown in Settings.

### Offline
`sw.js` precaches the shell, modules, fonts, icons, library, audio manifest and listed clips (cache name `dawai-card-<hash of the files>`, written by `tools/stamp-sw.mjs`). The app's own address always gets the stored `index.html`; other files, such as licence texts, open as themselves. On a published site files come from the cache first; on localhost from the network first. Updates install in the background; the app offers "نیا ورژن — تازہ کریں". User data never touches the network.

### Media
- Photos: `createImageBitmap` (EXIF-aware) → canvas ≤800 px → JPEG 0.82 → Blob in IndexedDB.
- Audio: MediaRecorder; `audio/mp4` if supported, else `audio/webm;codecs=opus`, else browser default; 90-second limit.

### Speech chain
helper recording → verified team clips (bundled files listed in `audio/manifest.json`, or admin-recorded clips marked verified) assembled only if **every** clip of the sentence exists → device voice whose `lang` starts with `ur` and that is stored on the phone → request to record. Hindi/English voices are never used.

### Canvas
Waits for `document.fonts.load` of Noto Nastaliq Urdu, sets `ctx.direction` to the direction of the chosen language, draws text in separate runs for Urdu and Latin, never uses html2canvas. The same canvas → Blob is used for print and share.

### Sharing and printing
`navigator.share({files})` when `canShare` allows; otherwise download. WhatsApp text uses `https://wa.me/?text=`. Printing injects the image/HTML into `#print-root` and calls `window.print()`.

### Security
CSP (`default-src 'self'`), no inline scripts, auto-escaped templates, backup import validation, AES-GCM-256 with PBKDF2-SHA-256 (310 000 iterations) for backups. See `SAFETY_AND_PRIVACY.md`.

### Deployment
Static files on Vercel. `vercel.json` sets security headers and `Cache-Control: no-cache` for `sw.js`. `.vercelignore` keeps `.env`, `tools/` and the documents out of the deployment.
