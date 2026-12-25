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
tools/            dev server and icon generator (not shipped logic)
docs/             product and test documents
```

**Why modules instead of one `app.js` file:** the prompt lists `app.js`; it remains the single entry point, but the code is split into small ES modules for readability and review. Browsers load them natively; nothing is compiled.

### Modules (`js/`)
| Module | Responsibility |
|---|---|
| `util.js` | safe HTML templating (auto-escaping), ids, amount parsing/formatting (fractions, Urdu digits) |
| `time.js` | local dates (never `toISOString` for dates), care-day boundary (03:00), bands, Urdu date/time text |
| `db.js` | IndexedDB open + versioned migrations, transactions, quota errors, blocked/version-change handling |
| `state.js` | session (localStorage), settings cache, current patient |
| `accounts.js` | demo accounts with salted SHA-256 hashes; client-side check (with a JS SHA-256 fallback for non-secure origins) |
| `model.js` | patients, medicines (versions, pending edits), schedule, day plan, dose records, stock ledger, prescriptions, readings, symptoms, history |
| `audio.js` | playback chain, Urdu voice detection, MediaRecorder recorder |
| `icons.js` / `strings.js` | SVG icons; screen explanations and spoken phrases |
| `ui.js` | chrome (top/bottom bars), toast, sheets/dialogs, confirm, image compression, photo inputs, project-mode badges |
| `canvas.js` | card, stickers, weekly chart, wallpaper, emergency card, QR card drawings |
| `features.js` | print, share/download, backup crypto, barcode/GS1, calendar (.ics), reminders, QR wrapper |
| `views/*.js` | screens grouped by area |

### Routing
Hash routes (`#/card/abc`). Each step of the wizard and each sheet pushes a history entry, so the Android Back button behaves as expected. Guards: no session → login; patient-mode lock → `#/patient`; doctor/pharmacist → their read-only routes.

### Data storage
IndexedDB `dawai-card`, version 1 (see `DATA_MODEL.md`). Migrations run in `onupgradeneeded` with a `switch (oldVersion)` fall-through so later versions add stores/indexes without losing data. `navigator.storage.persist()` is requested after the first saved card; status shown in Settings. Quota errors surface as a clear Urdu message.

### Local time
All calendar dates are built from local `Date` getters (`YYYY-MM-DD`). A dose belongs to a **care day**; doses recorded between 00:00 and 02:59 count for the previous day's night. Records store the actual timestamp, local date/time and time-zone name. The app re-renders at the next local midnight and when it becomes visible again; a changed time zone is shown in Settings.

### Offline
`sw.js` precaches the shell, modules, fonts, icons, library, audio manifest and listed clips (cache name `dawai-card-v<N>`). Navigations fall back to cached `index.html`. Updates install in the background; the app offers "نیا ورژن — تازہ کریں". User data never touches the network.

### Media
- Photos: `createImageBitmap` (EXIF-aware) → canvas ≤800 px → JPEG 0.82 → Blob in IndexedDB.
- Audio: MediaRecorder; `audio/mp4` if supported, else `audio/webm;codecs=opus`, else browser default; 90-second limit.

### Speech chain
helper recording → verified team clips (bundled files listed in `audio/manifest.json`, or admin-recorded clips marked verified) assembled only if **every** clip of the sentence exists → device voice whose `lang` starts with `ur` → request to record. Hindi/English voices are never used.

### Canvas
Waits for `document.fonts.load` of Noto Nastaliq Urdu, sets `ctx.direction = 'rtl'`, draws text in separate runs for Urdu and Latin, never uses html2canvas. The same canvas → Blob is used for print and share.

### Sharing and printing
`navigator.share({files})` when `canShare` allows; otherwise download. WhatsApp text uses `https://wa.me/?text=`. Printing injects the image/HTML into `#print-root` and calls `window.print()`.

### Security
CSP (`default-src 'self'`), no inline scripts, auto-escaped templates, backup import validation, AES-GCM-256 with PBKDF2-SHA-256 (310 000 iterations) for backups. See `SAFETY_AND_PRIVACY.md`.

### Deployment
Static files on Vercel. `vercel.json` sets security headers and `Cache-Control: no-cache` for `sw.js`. `.vercelignore` keeps `.env`, `tools/` and docs sources out of the deployment where not needed.
