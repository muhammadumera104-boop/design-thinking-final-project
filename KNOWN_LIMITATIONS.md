# Known limitations

What the app cannot do, or has not been proven to do, and what to do instead.

## Not tested yet

| Not tested | Why | What was done instead |
|---|---|---|
| A real Android phone or iPhone | No device was available | Phone sizes from 320×640 to 390×844 in Microsoft Edge |
| Urdu text on a real phone screen | As above | The bundled font was checked in every screen, print and picture, and letter tips were measured against button edges |
| A real microphone and camera | Test browsers used a simulated microphone; photos came from files | Recording, playback and photo compression ran with simulated input |
| Scanning a real barcode or a printed QR code | The test browsers have no barcode detector | The reading of GS1 text and the manual form were tested; the QR content was read in software |
| A real printer | — | PDF print output was looked at page by page |
| Real families, elderly patients, doctors or pharmacists | No user research was carried out | The assumptions to check are listed in `docs/PRODUCT_DISCOVERY.md` |
| Quality of an Urdu device voice | The test computer has none | The order of voices and the fallback were tested with a stand-in voice |

## Login is not security

- Roles only decide which screens open. There is no server that checks anything.
- The accounts, including the **admin's email address, are in `js/accounts.js`**. They are readable by anyone who opens the public site or repository. The password is stored as a salted hash, but `12345678` is very easy to guess.
- Never use a password from another service here. Anyone who can unlock the phone can get to the data. Use the phone's own screen lock.
- On a shared phone, everybody who opens the app sees the same patients.
- Doctor and pharmacist accounts show what is on **that phone**. They do not connect to a doctor's or pharmacist's own device.

## One phone, no synchronization

Two phones never update each other. If the son records the morning dose on his phone, his sister's phone does not know. Use one shared phone, send the handover summary, or move the data with a backup.

## Reminders

- A website cannot guarantee an alarm. Notifications from the app come only while it is open or still running in the background.
- The calendar file (`.ics`) puts repeating entries into the phone's calendar. It works with the app closed, but the phone's settings can silence it. It does not change by itself: export it again after every change of time.
- Only medicines with an exact time get a reminder. The app never guesses a time.

## Data can be lost

- Browsers may delete website data when storage is full, when "clear browsing data" is used, or on iPhone after a long time without use. The app asks for permanent storage, but the browser decides.
- The only protection is a backup kept outside the phone. A forgotten backup password cannot be recovered.
- Restoring replaces the data on the phone; it does not merge two phones.

## Audio

- **No team clips are bundled yet** (0 of 105, see `AUDIO_RECORDING_LIST.md`). Until then the app plays the family's recording or an Urdu voice stored on the device. If neither exists, it asks the family to record.
- Many phones have no Urdu voice. The app does not use a Hindi or English voice for Urdu. Voices that send the text to another company are off until the helper switches them on.
- Sentences made of clips say صبح، دوپہر، شام، رات, but not an exact time such as 8:15. Clips cannot say written instructions, unusual amounts, or as-needed medicines with a condition.
- Punjabi, Pashto, Sindhi, Balochi and Saraiki work only as family recordings.

## Languages

- The screens, prints and pictures exist in Urdu, English and Roman Urdu. English screens use an English voice; Urdu and Roman Urdu use an Urdu voice.
- Names, notes and instructions that somebody typed stay exactly as they were typed. A card in English can therefore contain Urdu words.
- The English and Roman Urdu wording was written for this project. No translator, doctor or pharmacist has checked it.
- Roman Urdu has no fixed spelling. Some readers may expect other spellings.
- The language belongs to the phone, not to the account. Everybody who uses the phone sees the last choice.
- The calendar file and pictures that were already saved keep the language in which they were made.

## Barcode and genuineness

- The scan button appears only if the browser has a barcode detector. Otherwise the numbers are typed.
- A barcode is read as text only: GTIN, batch and expiry. **It never proves that a medicine is genuine.** The app refers to DRAP and to a pharmacist.
- An expiry date that has not passed does not mean a medicine is safe.

## Sharing and printing

- WhatsApp opens with the picture or text; the person has to press send. The app never says that something was sent.
- Where a browser cannot share files, the picture is saved instead.
- A QR code can be read by anyone. It contains only medicines the helper ticked, no name, photo or sound. It has limited room, so long lists have to be shortened.
- The card is printed only after every medicine is confirmed. Stickers, charts and pictures can go out earlier, after a warning.
- Google Maps, DRAP and WhatsApp need internet.

## Medical limits, on purpose

The app does not suggest doses or times, does not read prescriptions, does not check interactions, gives no advice for a missed dose, does not judge blood pressure or sugar values, and never changes a schedule for Ramadan. It repeats what the helper typed. **If the helper types it wrong, the card is wrong**; the one-by-one confirmation reduces this risk but does not remove it.

## Small screens and large text

At 360×560 with the large text size, and on very small phones held sideways, the patient screen has to be scrolled to see everything. A line says so. At 320 px and wider with normal text, name, dose and food are visible at once.

## Time

- Dates come from the phone's own clock, never from UTC. If the clock or time zone of the phone is wrong, the records are wrong too.
- A day starts at 3:00 in the morning, so a night dose taken at 00:30 belongs to the evening before.
