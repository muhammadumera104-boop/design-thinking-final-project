# Dawai Card — دوائی کارڈ

![First page](docs/screenshots/en-desktop-01-first-page.webp)

A visual and voice medicine card for Pakistani households. A family member copies the doctor's prescription into the app, confirms every medicine, and the patient gets a card with the real packet photo, a large dose, food instruction and time colours.

**Live site:** https://dt-final-project-kappa.vercel.app

The screens can be shown in **English, Urdu or Roman Urdu**. English screens use an English voice; the other two only a real Urdu voice.

See the [screenshots](docs/screenshots/README.md), the [35 problems](docs/PROBLEMS_SOLVED.md), the [redesign summary](docs/REDESIGN_SUMMARY.md) and the [test report](docs/FUNCTIONAL_TEST_REPORT.md).

It is an installable web app (PWA) in plain HTML, CSS and JavaScript. No npm, no build step, no backend. All patient data stays in the browser of that phone.

> **The app never gives medical advice.** It does not suggest a medicine, dose or time, does not read prescriptions, and does not judge blood pressure or sugar values. Everything on a card was typed and confirmed by the helper.

## 1. Run it on your computer

You need [Node.js](https://nodejs.org) only for the small local server. Nothing is installed.

```powershell
node tools/dev-server.mjs
```

Open `http://localhost:4173`. Any other static server also works, but do not open `index.html` by double-clicking: modules, offline storage and the service worker need `http://localhost` or HTTPS.

After changing any file, refresh the offline file list:

```powershell
node tools/stamp-sw.mjs
```

### Sign in

The first page asks **Who are you?** Each role has its own login (`#/login/helper`, `/patient`, `/doctor`, `/pharmacist`, `/admin`), its own menu and its own home. An account opens only through the login of its role. On a role's login, one press on a sample account fills in the email and password.

The login only decides which screens open on this phone. It is **not security** (see [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md)).

| Role | Accounts | Opens |
|---|---|---|
| Admin | the project owner's account | Everything, plus accounts and the audio studio |
| Helper / family | `helper1@gmail.com` … `helper5@gmail.com` | Cards, daily record, stock, prints, backup |
| Patient | `patient1@gmail.com` … `patient5@gmail.com` | Only the four-button patient screen |
| Doctor | `doctor1@gmail.com` … `doctor5@gmail.com` | Reports and history, read only |
| Pharmacist | `pharmacist1@gmail.com` … `pharmacist5@gmail.com` | Stock and expiry, read only |

All demo accounts use the password `12345678`.

### Language

English is the language at the first start. The language button at the top of every screen offers **اردو**, **English** and **Roman Urdu**. The same three buttons are on the login page, in the settings and under **مدد** on the patient's screen. The choice stays on that phone and works offline.

- Cards, prints, stickers, pictures and WhatsApp texts follow the chosen language.
- Names and instructions that the family typed are never translated.
- English screens use an English voice; Urdu and Roman Urdu only a real Urdu voice.

## 2. Test it

1. Sign in as `helper1@gmail.com`. Press **Try the sample card** to try everything with a made-up patient.
2. Press **کارڈ بنائیں** and add a medicine with a made-up name. Confirm it with **ٹھیک ہے**.
3. On the card try **سنیں، پرنٹ، واٹس ایپ، مریض کو دیں**.
4. On the patient screen press **لے لی**, undo it, then **ابھی نہیں**. Leave by holding **باہر نکلیں** for 3 seconds, or with **دوسرا طریقہ**.
5. Press the globe at the top and choose **English**, then go back to **اردو** the same way.
6. Offline: open the live site once, wait a few seconds, switch on airplane mode, close and open the app again.

What was really tested, button by button, is in [BUTTON_TEST_REPORT.md](BUTTON_TEST_REPORT.md). The plan is in [docs/TEST_PLAN.md](docs/TEST_PLAN.md).

## 3. Install it as an app

- **Android (Chrome, Edge, Samsung Internet):** open the live site → menu ⋮ → **Install app** or **Add to Home screen**.
- **iPhone (Safari):** Share → **Add to Home Screen**. Do this before entering data: Safari keeps the installed app's data separately from the browser tab.
- **Computer (Chrome, Edge):** the install icon at the right of the address bar.

Open the installed app once while online so that everything is stored for offline use.

## 4. Deploy free with GitHub and Vercel

1. Push the project to a GitHub repository.
2. On [vercel.com](https://vercel.com) choose **Add New → Project** and import the repository.
3. Framework preset **Other**, no build command, output directory `.` (already set in `vercel.json`). Press **Deploy**.

Or from the project folder:

```powershell
vercel deploy --prod
```

No environment variables are needed: the app has no server and never reads `.env`. `.env` and other secrets are excluded by `.gitignore` and `.vercelignore`. Never put keys into the app's files, because everything a browser loads is public.

## 5. HTTPS

Vercel gives every deployment an `https://` address automatically, also for your own domain (**Project → Settings → Domains**). HTTPS is required: without it, browsers switch off the offline mode, installation, microphone and camera. `localhost` is the only exception. GitHub Pages, Netlify and Cloudflare Pages also work, since the app is only static files. The security headers in `vercel.json` then have to be set there.

## 6. Browser limits

Use an up-to-date Chrome, Edge, Samsung Internet or Safari. Private/incognito windows delete the data when closed. The most important limits:

- A website cannot guarantee an alarm while it is closed. The calendar file is the better reminder, but no guarantee either.
- Two phones do not synchronize.
- Barcode scanning appears only where the browser supports it. Typing the number always works.
- Clearing the browser's data deletes the cards. **Make backups.**

Details: [BROWSER_COMPATIBILITY.md](BROWSER_COMPATIBILITY.md) and [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md).

## 7. Audio recordings

The app speaks in this order: the family's own recording → complete clips checked by the team → an Urdu voice stored on the device → a request to record. It never uses a Hindi or English voice and never plays an incomplete sentence.

No team clips are bundled yet. The 105 file names and full sentences are in [AUDIO_RECORDING_LIST.md](AUDIO_RECORDING_LIST.md). Record them in the admin's audio studio, have a second person check them, export the ZIP into `audio/`, run `node tools/stamp-sw.mjs` and deploy.

Recording needs HTTPS (or localhost) and permission for the microphone.

## 8. Backup

1. **اور سہولتیں → بیک اپ**.
2. Choose a password of at least 6 characters (longer is safer) and press **بیک اپ بنائیں**. The file contains the cards, photos, recordings and history, encrypted with AES-256-GCM.
3. Keep the file somewhere other than the phone, for example a computer or your own cloud drive.
4. To restore, choose the file, type the password and confirm. The app checks the file first; damaged, foreign or newer files are refused and the existing data stays untouched. **Restoring replaces the data on that phone.**

There is no way to recover a forgotten password. Make a new backup after every change of prescription.

## Project files

| Path | What it is |
|---|---|
| `index.html`, `style.css`, `app.js` | Shell, design, routes |
| `js/` | Data, dates, audio, drawing, backup; `js/views/` has the screens, `js/lang/` the English and Roman Urdu words |
| `sw.js`, `manifest.json` | Offline mode and installation |
| `audio/`, `assets/`, `icons/`, `libraries/` | Clips, bundled Urdu font, demo drawings, icons, QR library |
| `tools/` | Local server, icon maker, service worker stamp (not deployed) |
| `docs/` | Discovery, PRD, flows, architecture, design system, data model, safety, test plan |

Reports: [BUTTON_TEST_REPORT.md](BUTTON_TEST_REPORT.md) · [DESIGN_PRINCIPLES_MAP.md](DESIGN_PRINCIPLES_MAP.md) · [BROWSER_COMPATIBILITY.md](BROWSER_COMPATIBILITY.md) · [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) · [AUDIO_RECORDING_LIST.md](AUDIO_RECORDING_LIST.md)

Font: Noto Nastaliq Urdu (SIL Open Font License, `assets/fonts/OFL.txt`). QR code: qrcode-generator (MIT, `libraries/qrcode-generator/LICENSE.txt`).
