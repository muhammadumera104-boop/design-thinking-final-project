# Audio recording list

Every clip the app can use: **105 clips**. This file was generated from `CLIPS` in `js/audio.js`, so the ids match the code.

**Status today: 0 of 105 recorded.** `audio/manifest.json` is empty on purpose. The app never pretends a clip exists: until clips are recorded and checked, it plays the family's own recording, then an Urdu voice stored on the device, and otherwise asks the family to record.

## How to record

1. Sign in as admin and open **اور سہولتیں → آوازوں کا اسٹوڈیو** (`#/audio-studio`), or record in any app.
2. Read the **complete text** in the table, in a calm, clear, everyday Urdu voice, in a quiet room. No music. About 0.2 s of silence at the start and end.
3. Do not shorten, translate or change a sentence.
4. File format: **AAC in .m4a** (mono, 44.1 kHz, about 64 kbps). This plays on Android and iPhone.
5. A **second person** listens to each clip and marks it as checked. A clip that is not checked is never played.

## How to put the clips into the app

1. In the studio press **تصدیق شدہ آوازیں فائل میں نکالیں**. It makes a ZIP with an `audio` folder and a ready `manifest.json`.
2. Unpack it over the project's `audio/` folder.
3. Run `node tools/stamp-sw.mjs`, commit and deploy. The clips are then stored for offline use on every phone.

By hand: save the file as `audio/<id>.m4a` and add this to `clips` in `audio/manifest.json`:

```json
{ "id": "band-morning", "file": "audio/band-morning.m4a", "verified": true, "verifiedBy": "name of the person who checked it" }
```

## How a medicine sentence is built

`band-…` + `this-medicine` + `amt-…` + `unit-…` + `food-…`, for example: صبح · یہ دوا · ایک · گولی · کھانے کے بعد لینی ہے۔

If even one of these clips is missing or unchecked, **none** of them is played. An incomplete medicine sentence could mislead a patient.

Clips cannot make these sentences, so a family recording is needed: written instructions (injection, ointment), amounts that are not in the table, "عدد", as-needed medicines with a condition, and exact clock times (a clip sentence says صبح, not 8:15).

## The clips

### Time of day — وقت

| # | File | Complete text to read |
|---|---|---|
| 1 | `audio/band-morning.m4a` | صبح |
| 2 | `audio/band-noon.m4a` | دوپہر |
| 3 | `audio/band-evening.m4a` | شام |
| 4 | `audio/band-night.m4a` | رات |
| 5 | `audio/band-asneeded.m4a` | ضرورت کے وقت |

### Joining words — جوڑ

| # | File | Complete text to read |
|---|---|---|
| 6 | `audio/this-medicine.m4a` | یہ دوا |

### Amounts — مقدار

| # | File | Complete text to read |
|---|---|---|
| 7 | `audio/amt-0.25.m4a` | چوتھائی |
| 8 | `audio/amt-0.5.m4a` | آدھی |
| 9 | `audio/amt-0.75.m4a` | پون |
| 10 | `audio/amt-1.m4a` | ایک |
| 11 | `audio/amt-1.5.m4a` | ڈیڑھ |
| 12 | `audio/amt-2.m4a` | دو |
| 13 | `audio/amt-2.5.m4a` | ڈھائی |
| 14 | `audio/amt-3.m4a` | تین |
| 15 | `audio/amt-4.m4a` | چار |
| 16 | `audio/amt-5.m4a` | پانچ |
| 17 | `audio/amt-6.m4a` | چھ |
| 18 | `audio/amt-7.m4a` | سات |
| 19 | `audio/amt-8.m4a` | آٹھ |
| 20 | `audio/amt-10.m4a` | دس |
| 21 | `audio/amt-15.m4a` | پندرہ |
| 22 | `audio/amt-20.m4a` | بیس |
| 23 | `audio/amt-0.5m.m4a` | آدھا |

### Units — اکائی

| # | File | Complete text to read |
|---|---|---|
| 24 | `audio/unit-tablet-1.m4a` | گولی |
| 25 | `audio/unit-tablet-n.m4a` | گولیاں |
| 26 | `audio/unit-capsule.m4a` | کیپسول |
| 27 | `audio/unit-ml.m4a` | ملی لیٹر |
| 28 | `audio/unit-drops-1.m4a` | قطرہ |
| 29 | `audio/unit-drops-n.m4a` | قطرے |
| 30 | `audio/unit-puff.m4a` | پف |

### Food instruction (completes the sentence) — کھانا

| # | File | Complete text to read |
|---|---|---|
| 31 | `audio/food-before.m4a` | کھانے سے پہلے لیں |
| 32 | `audio/food-after.m4a` | کھانے کے بعد لیں |
| 33 | `audio/food-none.m4a` | لیں |

### Messages — پیغام

| # | File | Complete text to read |
|---|---|---|
| 34 | `audio/ui-taken.m4a` | دوا کا اندراج ہو گیا۔ |
| 35 | `audio/ui-notnow.m4a` | ٹھیک ہے۔ ڈاکٹر یا فارماسسٹ سے پوچھیں۔ |
| 36 | `audio/ui-nothing-now.m4a` | ابھی کوئی دوا نہیں۔ |
| 37 | `audio/ui-all-done.m4a` | آج کی سب دوائیں ہو گئیں۔ |

### Learning test questions — تین سوال

| # | File | Complete text to read |
|---|---|---|
| 38 | `audio/quiz-morning.m4a` | صبح کون سی دوا لینی ہے؟ |
| 39 | `audio/quiz-noon.m4a` | دوپہر کو کون سی دوا لینی ہے؟ |
| 40 | `audio/quiz-evening.m4a` | شام کو کون سی دوا لینی ہے؟ |
| 41 | `audio/quiz-night.m4a` | رات کو کون سی دوا لینی ہے؟ |
| 42 | `audio/quiz-asneeded.m4a` | صرف ضرورت کے وقت کون سی دوا لینی ہے؟ |
| 43 | `audio/quiz-before.m4a` | کھانے سے پہلے کون سی دوا لینی ہے؟ |
| 44 | `audio/quiz-after.m4a` | کھانے کے بعد کون سی دوا لینی ہے؟ |
| 45 | `audio/quiz-when.m4a` | یہ دوا کب لینی ہے؟ |
| 46 | `audio/quiz-food.m4a` | یہ دوا کھانے سے پہلے لینی ہے یا بعد میں؟ |
| 47 | `audio/quiz-right.m4a` | جی ہاں، یہی ہے۔ |

### Meaning of each sign — نشانوں کا مطلب

| # | File | Complete text to read |
|---|---|---|
| 48 | `audio/sign-sunrise.m4a` | نکلتے سورج کا نشان: یہ صبح کی دوا ہے۔ |
| 49 | `audio/sign-sun.m4a` | پورے سورج کا نشان: یہ دوپہر کی دوا ہے۔ |
| 50 | `audio/sign-sunset.m4a` | ڈوبتے سورج کا نشان: یہ شام کی دوا ہے۔ |
| 51 | `audio/sign-moon.m4a` | چاند کا نشان: یہ رات کی دوا ہے۔ |
| 52 | `audio/sign-food-before.m4a` | پلیٹ سے پہلے گولی کا نشان: یہ دوا کھانے سے پہلے لینی ہے۔ |
| 53 | `audio/sign-food-after.m4a` | پلیٹ کے بعد گولی کا نشان: یہ دوا کھانے کے بعد لینی ہے۔ |
| 54 | `audio/sign-tick-circle.m4a` | ٹک کا نشان: دوا لے لی گئی اور لکھ دی گئی۔ |
| 55 | `audio/sign-pause.m4a` | رکنے کا نشان: ابھی یہ دوا نہیں لی گئی۔ |
| 56 | `audio/sign-speaker.m4a` | اسپیکر کا نشان: اسے دبا کر ہدایت آواز میں سنیں۔ |
| 57 | `audio/sign-help.m4a` | سوال کا نشان: مدد لینے کے لیے اسے دبائیں۔ |
| 58 | `audio/sign-warning.m4a` | تکون کا نشان: رک کر لکھی ہوئی بات پڑھیں۔ |
| 59 | `audio/sign-emergency.m4a` | ہسپتال کا نشان: ایمرجنسی کی معلومات اور 1122 کا فون یہاں ہے۔ |

### What each screen is for — صفحوں کی وضاحت

| # | File | Complete text to read |
|---|---|---|
| 60 | `audio/help-login.m4a` | یہ لاگ اِن کا صفحہ ہے۔ اپنی ای میل اور پاس ورڈ لکھیں۔ گھر والے کارڈ بناتے ہیں، مریض صرف اپنی دوا دیکھتے ہیں۔ |
| 61 | `audio/help-home.m4a` | یہ دوائی کارڈ کا پہلا صفحہ ہے۔ یہاں سے آپ کسی مریض کے لیے دوا کا تصویری کارڈ بنا سکتے ہیں۔ نیا کارڈ بنانے کے لیے سبز بٹن کارڈ بنائیں دبائیں۔ |
| 62 | `audio/help-create1.m4a` | یہ کارڈ بنانے کا پہلا قدم ہے۔ مریض کا نام لکھیں یا پہلے سے بنا ہوا مریض چنیں۔ |
| 63 | `audio/help-create2.m4a` | اس قدم میں دوا کی تصویر لیں یا نام لکھیں، اور دوا کی قسم چنیں۔ تصویر صرف پہچان کے لیے ہے۔ |
| 64 | `audio/help-create3.m4a` | اس قدم میں ڈاکٹر کی پرچی دیکھ کر لکھیں کہ دوا کس وقت اور کتنی لینی ہے۔ ایپ خود کوئی مقدار نہیں بتاتی۔ |
| 65 | `audio/help-create4.m4a` | اس قدم میں چنیں کہ دوا کھانے سے پہلے لینی ہے، کھانے کے بعد، یا کوئی خاص شرط نہیں۔ |
| 66 | `audio/help-create5.m4a` | اس قدم میں لکھیں کہ دوا کب سے کب تک لینی ہے اور کس دن۔ ٹھیک وقت لکھنا اختیاری ہے۔ |
| 67 | `audio/help-create6.m4a` | اس قدم میں آپ اپنی آواز میں دوا کی ہدایت ریکارڈ کر سکتے ہیں تاکہ مریض سن سکے۔ |
| 68 | `audio/help-createReview.m4a` | یہ اس دوا کا خلاصہ ہے۔ چاہیں تو اور تفصیل لکھیں۔ پھر ایک اور دوا شامل کریں یا چیک کریں۔ |
| 69 | `audio/help-confirm.m4a` | یہ تصدیق کا صفحہ ہے۔ ہر دوا کو پرچی سے ملائیں۔ ٹھیک ہو تو ٹھیک ہے دبائیں، ورنہ بدلیں۔ سب دوائیں ٹھیک ہونے پر ہی کارڈ بنے گا۔ |
| 70 | `audio/help-cards.m4a` | یہاں آپ کے بنائے ہوئے سب کارڈ ہیں۔ کسی کارڈ کو کھولنے کے لیے اس پر دبائیں۔ |
| 71 | `audio/help-card.m4a` | یہ مریض کا دوائی کارڈ ہے۔ صبح سے رات تک دوائیں رنگوں کے ساتھ ہیں۔ نیچے سننے، پرنٹ، واٹس ایپ اور مریض کو دینے کے بٹن ہیں۔ |
| 72 | `audio/help-med.m4a` | یہ ایک دوا کی پوری تفصیل ہے۔ یہاں سے دوا بدلیں، اسٹاک دیکھیں یا دوا بند کریں۔ |
| 73 | `audio/help-today.m4a` | یہ آج کی دواؤں کی فہرست ہے۔ جو دوا دی، اس پر لے لی دبائیں۔ غلطی ہو تو واپس کریں۔ |
| 74 | `audio/help-handover.m4a` | یہ ذمہ داری سونپنے کا صفحہ ہے۔ اگلے شخص کے لیے آج کی صورتحال اور نوٹ یہاں ہیں۔ |
| 75 | `audio/help-stopped.m4a` | یہ بند کی گئی دواؤں کی فہرست ہے۔ پرانا ریکارڈ یہاں محفوظ رہتا ہے۔ |
| 76 | `audio/help-patientInfo.m4a` | یہاں مریض کا نام، گھر والوں کا فون اور ایمرجنسی کی معلومات لکھیں۔ |
| 77 | `audio/help-patient.m4a` | یہ مریض کی سکرین ہے۔ ابھی کی دوا اوپر ہے۔ دوا لے لی تو لے لی دبائیں۔ سننے کے لیے سنیں دبائیں۔ مدد کے لیے مدد دبائیں۔ |
| 78 | `audio/help-more.m4a` | یہاں دوائی کارڈ کی باقی سہولتیں ہیں: یاد دہانی، حفاظت، ڈاکٹر، پرنٹ اور گھر والے۔ |
| 79 | `audio/help-reminders.m4a` | یہاں یاد دہانی کے طریقے ہیں۔ فون کے کیلنڈر میں الارم لگانا بہتر طریقہ ہے، مگر یہ بھی ضمانت نہیں۔ لگا کر ایک بار آزما لیں۔ |
| 80 | `audio/help-missed.m4a` | یہاں پچھلے دنوں کی وہ دوائیں ہیں جن کا اندراج نہیں ہوا یا جو نہیں لی گئیں۔ |
| 81 | `audio/help-learn.m4a` | یہاں تین آسان سوال ہیں تاکہ پتا چلے کہ کارڈ سمجھ آ گیا ہے۔ سوال سن کر درست تصویر پر دبائیں۔ یہ کوئی امتحان نہیں ہے۔ |
| 82 | `audio/help-ramadan.m4a` | یہاں رمضان کے لیبل لگائیں۔ ایپ دوا کا وقت نہیں بدلتی، صرف سحری یا افطار کا لیبل دکھاتی ہے۔ |
| 83 | `audio/help-expiry.m4a` | یہاں دواؤں کی میعاد ہے۔ سرخ والی دوا کی میعاد ختم ہو چکی ہے۔ |
| 84 | `audio/help-stock.m4a` | یہاں دیکھیں کہ کس دوا کی کتنی مقدار باقی ہے اور نئی ڈبی کا اندراج کریں۔ |
| 85 | `audio/help-scan.m4a` | یہاں ڈبی کا بارکوڈ اسکین کریں۔ بارکوڈ سے دوا کے اصلی ہونے کا ثبوت نہیں ملتا۔ |
| 86 | `audio/help-verify.m4a` | یہاں دوا کی تصدیق کے سرکاری ذرائع ہیں۔ یہ ایپ خود کسی دوا کو اصلی یا نقلی نہیں کہتی۔ |
| 87 | `audio/help-rx.m4a` | یہاں ڈاکٹر کی ہر نئی پرچی کا ریکارڈ ہے اور یہ کہ کون سی دوا جاری، بدلی یا بند ہوئی۔ |
| 88 | `audio/help-rxNew.m4a` | نئی پرچی پر ہر موجودہ دوا کے لیے چنیں: جاری، بدلی یا بند۔ |
| 89 | `audio/help-report.m4a` | یہ ڈاکٹر کے لیے رپورٹ ہے۔ اسے پرنٹ کریں یا فون پر دکھائیں۔ نیچے ڈاکٹر سے پوچھنے کے چار سوال ہیں۔ |
| 90 | `audio/help-readings.m4a` | یہاں بلڈ پریشر اور شوگر کے نمبر لکھیں۔ ایپ ان نمبروں کا مطلب نہیں بتاتی۔ |
| 91 | `audio/help-symptoms.m4a` | یہاں طبیعت کے بارے میں نوٹ لکھیں تاکہ ڈاکٹر کو دکھا سکیں۔ |
| 92 | `audio/help-weekly.m4a` | یہ ہفتے بھر کا چارٹ ہے۔ کس دن کون سی دوا لی گئی، یہاں نظر آتا ہے۔ اسے پرنٹ بھی کر سکتے ہیں۔ |
| 93 | `audio/help-summary.m4a` | یہ دواؤں کی تحریری فہرست ہے جسے رشتہ داروں کو بھیجا جا سکتا ہے۔ |
| 94 | `audio/help-stickers.m4a` | یہاں دوا کی ڈبیوں پر لگانے کے لیے رنگین اسٹیکر بنتے ہیں۔ |
| 95 | `audio/help-wallpaper.m4a` | یہاں فون کی لاک سکرین کے لیے تصویر بنتی ہے۔ اس میں مریض کا نام نہیں ہوتا، اور صرف وہی دوائیں آتی ہیں جو آپ خود چنیں۔ |
| 96 | `audio/help-emergency.m4a` | یہ ایمرجنسی کا صفحہ ہے۔ 1122 پر فون کریں اور یہ معلومات ڈاکٹر کو دکھائیں۔ |
| 97 | `audio/help-qr.m4a` | یہاں دواؤں کی فہرست کا کیو آر کوڈ بنتا ہے۔ صرف وہی دوائیں آتی ہیں جو آپ خود چنیں۔ اس میں مریض کا نام، تصویر یا آواز نہیں ہوتی۔ |
| 98 | `audio/help-backup.m4a` | یہاں سارا ڈیٹا پاس ورڈ کے ساتھ محفوظ فائل میں نکالیں یا واپس لائیں۔ |
| 99 | `audio/help-settings.m4a` | یہاں متن کا سائز، پروجیکٹ موڈ، آپ کا نام اور فون کی جگہ کی سیٹنگ ہے۔ |
| 100 | `audio/help-about.m4a` | یہ صفحہ بتاتا ہے کہ دوائی کارڈ کیوں اور کیسے بنا، اور کون سے ڈیزائن اصول کہاں استعمال ہوئے۔ |
| 101 | `audio/help-admin.m4a` | یہ ایڈمن کا صفحہ ہے: اکاؤنٹس کی فہرست، ٹیم آڈیو اور ڈیٹا۔ |
| 102 | `audio/help-audioStudio.m4a` | یہاں ٹیم کے لوگ آواز کے ٹکڑے ریکارڈ کرتے ہیں۔ دوسرا شخص سن کر تصدیق کرے تو ہی وہ آواز استعمال ہو گی۔ |
| 103 | `audio/help-doctor.m4a` | یہ ڈاکٹر کا صفحہ ہے۔ آپ مریض کی رپورٹ دیکھ سکتے ہیں مگر کچھ بدل نہیں سکتے۔ |
| 104 | `audio/help-pharmacist.m4a` | یہ فارماسسٹ کا صفحہ ہے۔ اسٹاک اور میعاد دیکھیں۔ یہاں کچھ بدلا نہیں جا سکتا۔ |
| 105 | `audio/help-notFound.m4a` | یہ صفحہ نہیں ملا۔ پہلے صفحے پر واپس جائیں۔ |

## Family recordings

These are not in the list because each family makes its own, for each medicine, in Urdu, Punjabi, Pashto, Sindhi, Balochi or Saraiki. One recording holds the whole instruction, read from the confirmed card, for example: "امی، یہ دوا ڈاکٹر نے لکھی ہے: صبح ایک گولی، کھانے کے بعد۔" It always has priority over every clip.
