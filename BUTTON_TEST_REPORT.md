# Button test report

Date: 25 December 2026. App version 1.0.0.

## How it was tested

The app ran on `localhost` in a real browser (Microsoft Edge, automated, and Chromium by hand) mostly at 360×740. Buttons were pressed and the result was read from the screen and from the stored data. The files of the first release were compared byte by byte with the tested ones: all 63 were identical. The language button came later on the same day; its tests are under "Languages".

| Mark | Meaning |
|---|---|
| ✅ | **Actually pressed.** The expected result was seen |
| 🟡 | **Pressed, with a stand-in for the last step.** The system's own print, share, WhatsApp, map, camera or microphone was replaced or simulated, so the real one was not proven |
| ❌ | **Not tested** |

**No real phone, printer, camera, microphone or barcode was used.** See `KNOWN_LIMITATIONS.md`.

## Login and top bar

| Button | Result | What was seen |
|---|---|---|
| Login | ✅ | Correct, wrong and missing password; admin, helper, patient, doctor and pharmacist accounts |
| Show password (eye) | ✅ | Text visible and hidden |
| Demo account list | ✅ | Fills in the email; the password is typed; the admin is not listed |
| Back arrow | ✅ | Returns to the page before; an open sheet closes first |
| Globe (language) | ✅ | Opens اردو، English، Roman Urdu; the same page comes back in the new language |
| Speaker "یہ صفحہ؟" | 🟡 | Opens the explanation on every page; the voice was a stand-in |
| کارڈ بنائیں، میرے کارڈ، اور سہولتیں | ✅ | Open the right page from every screen |
| تازہ کریں (new version) | ✅ | Loads the new version; data and login stay |

## Home and cards

| Button | Result | What was seen |
|---|---|---|
| آج کی دوائیں، کارڈ، اسٹاک | ✅ | Open the page of that patient |
| نمونہ کارڈ کھولیں | ✅ | Opens the demo patient |
| نئے مریض کا کارڈ | ✅ | Starts the wizard with "new patient" chosen |
| Card: سنیں / روکیں | 🟡 | Reads morning → night with highlight; stops; stand-in voice |
| Card: پرنٹ | 🟡 | 1 page and 2 pages, checked as PDF; refused while a medicine is unconfirmed |
| Card: واٹس ایپ | 🟡 | Asks first, then hands the same picture to a stand-in share window |
| Card: مریض کو دیں | ✅ | Explains, then opens the patient screen |
| پہلے تصدیق مکمل کریں، واپس، پھر بھی نکالیں | ✅ | Card print and share are blocked until everything is confirmed; stickers and charts may go out after a warning |
| Tiles on the card (آج کی دوائیں، ایک اور دوا، نئی پرچی، اسٹاک، مریض کی معلومات، بند دوائیں) | ✅ | Open the right page |

## Creating a card

| Button | Result | What was seen |
|---|---|---|
| آگے، واپس، نیا شروع کریں | ✅ | Missing answers are named; typed text is kept |
| Photo of box, strip, medicine | 🟡 | Photos from files: saved, shown, changed, removed; a wrong file is refused. No real camera |
| Seven medicine types | ✅ | Each asks for its own unit; injection and ointment ask for written words |
| Times, amounts, ½ and other fractions, ml, drops | ✅ | Repeated in words; nothing is filled in beforehand |
| Food, start, end, days, ongoing, weekdays, as needed | ✅ | Saved and shown the same everywhere |
| ریکارڈ کریں، روکیں، سنیں، دوبارہ، آواز ہٹائیں | 🟡 | Whole path with a simulated microphone |
| اور تفصیل | ✅ | All fields, including the prescription photo |
| ایک اور دوا، چیک کریں | ✅ | Next medicine; confirmation |
| Similar name warning: پرانی دوا دیکھیں، پھر بھی الگ دوا شامل کریں، واپس | ✅ | Same name, similar name and another strength |
| Confirmation: ٹھیک ہے، بدلیں | ✅ | Only confirmed medicines reach the card |
| یہ دوا ہٹائیں، یہ تبدیلی منسوخ کریں، مکمل کریں | ✅ | Ask first; the old instruction stays |

## Daily use

| Button | Result | What was seen |
|---|---|---|
| لے لی (patient) | ✅ | Green tick, date and time, stock reduced once, next medicine; a double press is refused |
| واپس کریں | ✅ | Record and stock return |
| ابھی نہیں and the four reasons | ✅ | No stock change; the advice line is shown |
| سنیں (patient) | 🟡 | Family recording played; stand-in for the device voice; asks to record if there is nothing |
| مدد | ✅ | Family numbers and 1122; the numbers were not called |
| باہر نکلیں (hold 3 s) | ✅ | A short press does nothing; works by touch, mouse and keyboard |
| دوسرا طریقہ | ✅ | A wrong number is refused, the right one leaves |
| Today: لے لی، لے لی تھی، نہیں لی، ابھی لی، اب لے لی، دراصل لے لی تھی | ✅ | Ask for the time where needed; a future time is refused |
| پچھلا دن، اگلا دن | ✅ | Change the day |
| Missed page: buttons for each dose | ✅ | Recorded, corrected and taken back |
| Handover: نوٹ محفوظ کریں، کاپی کریں | ✅ | Saved with name and time; copied |
| Handover: بھیجیں، پرنٹ | 🟡 | Stand-in share and print |

## More features

| Button | Result | What was seen |
|---|---|---|
| All tiles in اور سہولتیں | ✅ | Every one opens its page |
| Patient chooser | ✅ | Changes the patient for all tiles |
| Calendar file | ✅ | File read line by line; not imported into a real calendar |
| Reminder switch | ✅ | A real notification appeared at the right minute on the computer; none for a recorded dose |
| Learning test: answers، سوال سنیں، دوبارہ کریں | ✅ | Right and wrong answers; exactly one right answer in 600 random tests |
| Ramadan labels | ✅ | Schedule unchanged |
| Stock: نئی ڈبی، گنتی درست کریں، ہٹائیں | ✅ | Ledger adds up; never below zero |
| دوبارہ منگوائیں | 🟡 | Message with name, photo, rest and wanted amount; stand-in WhatsApp |
| Google Maps، dra.gov.pk | 🟡 | The address of the link was checked; not followed |
| Barcode: typed numbers، پڑھیں | ✅ | Right, wrong, EAN and unknown codes |
| Barcode: camera | 🟡 | Only with a stand-in detector; hidden where unsupported |
| New prescription: جاری، بدلی، بند، photo, save | ✅ | Every medicine must be answered |
| نئی ہدایت لکھیں، ہدایت نہیں بدلی | ✅ | Label for 7 days, only when the instruction really changed |
| Stop a medicine, bring it back | ✅ | Kept in the stopped list; returns only after confirmation |
| Report: 7، 14، 30 days | ✅ | The period changes |
| Report: پرنٹ | 🟡 | 3 pages, checked as PDF |
| Readings and symptoms: save, delete | ✅ | Unlikely numbers are asked about, never judged |
| Weekly chart: week before / after, blank chart, zoom | ✅ | As expected |
| Weekly chart, stickers, wallpaper, QR, emergency card: print and share | 🟡 | Pictures looked at; stand-in print and share. The QR content was read by software, not with a phone |
| Choosing medicines for wallpaper and QR | ✅ | Nothing is included until ticked |
| ریسکیو 1122 and family numbers | 🟡 | The link is `tel:1122`; never called |
| خالی کریں (kept form) | ✅ | Typed text comes back later and can be cleared |

## Backup, settings, admin

| Button | Result | What was seen |
|---|---|---|
| بیک اپ بنائیں | ✅ | Encrypted file; nothing readable inside |
| Restore | ✅ | Identical data returns; nine kinds of bad files or passwords are refused |
| Text size, name, Project Mode | ✅ | Change at once and stay |
| Permanent storage | ✅ | The answer of the browser is shown (the test browser refused) |
| لاگ آؤٹ | ✅ | Back to login |
| Delete a patient, delete all data | ✅ | Only after typing the word shown |
| Audio studio: record, listen, check, withdraw, delete, export | 🟡 | Simulated microphone; a clip cannot be checked by the person who recorded it |
| Doctor and pharmacist pages | ✅ | Open; no control changes data |

## Languages

| What | Result | What was seen |
|---|---|---|
| Buttons on the login page, at the top, in the settings, under مدد on the patient's screen | ✅ | Real clicks; the page stays, the patient's screen stays locked, nobody is signed out |
| Half-filled form | ✅ | Typed text is still there after the change. The login form starts empty again; a typed password is not kept anywhere |
| All pages in English and Roman Urdu | ✅ | 320 px, 360 px and large text: no word left in Urdu by mistake, nothing cut off or outside the screen |
| Same work in all three languages | ✅ | Seven kinds of medicine, doses, stock, numbers, notes, prescription: the saved data is identical |
| Backup made in one language, restored in another | ✅ | Everything returns |
| Offline | ✅ | Server switched off, language chosen for the first time afterwards: 28 pages open |
| Cards, stickers, charts, wallpaper, prints | 🟡 | Pictures and PDF pages were looked at; no real printer |
| Voice | 🟡 | The spoken sentences are the same Urdu in all three languages; the voice was a stand-in |
| Urdu screens | ✅ | Compared page by page with the version before: no unwanted change |
| Wording checked by a translator, doctor or pharmacist | ❌ | |

## Beyond buttons

| Area | Result |
|---|---|
| Offline | ✅ Local copy with the server really switched off: the app opened, 33 pages worked, a dose was recorded, a picture made, a sound played, a backup saved |
| Live site | ✅ Opened in a fresh browser without signing in: login page, font, install check, all 63 files stored; opened again with every network address blocked. Flows behind the login were tested on `localhost` only, with the same files |
| Browser back button | ✅ On all main paths and with open sheets |
| Phone sizes | ✅ 320×640, 360×560, 360×640, 360×740, 390×844, sideways, tablet, computer; normal and large text |
| Accessibility | ✅ 41 pages and 10 further screens: every control has a name, no contrast below the limit, headings in order, visible focus ring. No test with a real screen reader ❌ |
| Links on the About page | ✅ The licence texts open beside the app (this was broken and is fixed) |
| Installation | ✅ The browser reports no manifest or install errors. Installing on a real phone ❌ |
| Midnight | ✅ With a shifted clock |
| Change of time zone | ❌ Dates come from the phone's local clock; the change itself was not simulated |
| Real users | ❌ No usability test with patients or families |
