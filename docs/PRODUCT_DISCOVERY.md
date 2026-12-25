# Product Discovery — Dawai Card (دوائی کارڈ)

Status: desk research only. **No interviews, field visits or usability tests with real households have been done yet.** Every claim about real users below is either cited or listed as an assumption to validate.

## 1. Problem statement

A doctor in Pakistan usually writes the prescription in English. At home, the patient — often an older parent — has to work out, from that paper and a pile of similar-looking packets:

- which medicine is which,
- how much to take (a whole tablet, half, 5 ml…),
- when to take it, and whether before or after food,
- whether today's dose has already been given by someone else in the family,
- which old medicines stopped when a new prescription arrived.

Family members help, but they are not always home, and two helpers can each give the same dose because nobody can see that it was already given. Existing Pakistani digital-health products are built around *buying* medicine or *consulting* a doctor, not around *understanding and coordinating* medicine at home.

## 2. Target user groups

| Group | What they need | Constraint |
|---|---|---|
| Older patients | Recognise *their* medicine and the dose for *now* | May not read English (or any script) comfortably; eyesight; unfamiliar with apps |
| Primary helper (son, daughter, daughter-in-law, spouse) | Turn the prescription into something the patient can follow; keep track | Busy; limited time; varies in tech comfort |
| Secondary helpers (siblings, relatives, domestic help) | Know what was already given and what is left | May arrive mid-day with no context |
| Low-literacy caregivers | Follow pictures, colours and voice | Text-heavy screens fail them |
| Doctor / pharmacist (occasional) | A clear summary of what the patient actually takes | Short consultation time |

## 3. Main household scenarios (designed for)

1. **Coming home from the clinic.** The helper photographs each packet and enters the dose exactly as written, one question at a time. The patient gets a picture card ordered morning → night.
2. **"Did Ammi already take the morning tablet?"** Anyone opening the app sees *"یہ دوا آج صبح 8:05 پر دے دی گئی ہے۔"* and the button to record it again is disabled.
3. **Shift change between siblings.** The morning helper sends a handover summary: given, pending, skipped — with times and who recorded them.
4. **New prescription.** Every existing medicine must be marked continued / changed / stopped before the new list is saved. Stopped medicines move to a history list; nothing is deleted.
5. **Packet nearly empty.** The app shows the remaining count in plain words and prepares a refill message for the pharmacy; the helper sends it themselves.
6. **Doctor visit.** A one-page report: current and stopped medicines, changes, 30-day record, missed doses with reasons, BP/sugar readings and symptoms (no "normal/abnormal" labels), plus four questions to ask.
7. **Phone handed to the patient.** Patient mode shows only the medicine for now and four buttons: لے لی، ابھی نہیں، سنیں، مدد.

## 4. Existing alternatives (desk research)

| Product | What it is | Relevance to this problem |
|---|---|---|
| **Dawaai** | Karachi-based online pharmacy; app lists prescription upload, cash-on-delivery, lab tests, online doctors and refill reminders ([App Store](https://apps.apple.com/pk/app/dawaai/id1338629177), [dShops](https://dawaai.pk/dShops)) | Solves *buying*; does not turn a prescription into a picture card or coordinate doses between family members |
| **"Dawa Asaan"** | We could not find a standalone product by this exact name. The closest match is Dawaai's *Asaan* order: upload a prescription and a customer-service agent calls to collect details ([Dawaai FAQ](https://dawaai.pk/faq)) | Confirms the pattern: prescription → human → order. Needs validation of what the team meant by this name |
| **Sehat Kahani** | Telemedicine with e-clinics and a network of women doctors ([Wikipedia](https://en.wikipedia.org/wiki/Sehat_Kahani), [GSMA case study](https://www.gsma.com/mobilefordevelopment/wp-content/uploads/2019/05/Sehat-Kahani-Employing-mobile-technology-to-connect-women-doctors-to-underserved-communities-in-Pakistan.pdf)) | Solves *access to a doctor*; the at-home medicine routine after the consultation is outside its scope |
| **DVAGO** | Online pharmacy and stores with fast delivery and lab tests ([dvago.pk](https://www.dvago.pk/), [authenticity blog](https://www.dvago.pk/blogs/medicine-authenticity-in-pakistan-and-how-dvago-plays-a-role)) | Solves *supply*; same gap as Dawaai |
| **DRAP** | The regulator publishes recall, rapid and safety alerts ([dra.gov.pk](https://www.dra.gov.pk/), [safety info](https://www.dra.gov.pk/category/safety_info/)) | Authoritative source to *link to*; not a household tool |
| **Mehfooz Dawa** | Government app launched in November 2026 to verify medicine packs by 2D barcode / batch, register complaints and report shortages ([Dawn](https://dawn.com/news/2047200), [Radio Pakistan](https://radio.gov.pk/26-11-2026/prime-minister-launches-mehfooz-dawa-application), [APP](https://www.app.com.pk/domestic/mehfooz-dawa-app-strengthens-medicines-verification-system/), [Arab News](https://www.arabnews.pk/pakistan/pakistan-launches-app-to-check-medicines-for-counterfeits-verify-prices-3008133)) | Verification belongs there. Dawai Card links to official resources and never claims a scan proves authenticity |
| **Medisafe** (international) | Reminders; a "Medfriend" is alerted when the patient takes no action on a reminder; a Medfriend can view but not mark doses ([help centre](https://help-center.medisafe.com/en/articles/8395236-all-about-medfriends)) | Proven pattern for caregiver visibility, but needs accounts, a backend and English literacy |
| **MyTherapy** (international) | Reminders, measurements (BP, sugar), symptom journal, doctor summary ([App Store](https://apps.apple.com/app/id662170995)) | Proven pattern for doctor reports; English/text-first, not designed for low literacy |

## 5. Identified gaps

1. **Understanding, not ordering.** None of the local products we found turns a prescription into a *visual* instruction a non-reader can follow.
2. **Shared household responsibility.** Several people give medicine to one patient; nobody can see what the others did.
3. **Prescription changes.** Old packets stay in the house; no tool forces the question "does this one continue?"
4. **Voice in the family's own language.** Local apps are text-first; international ones are English-first. A helper recording in Punjabi, Pashto, Sindhi, Balochi or Saraiki is a simple, robust answer.
5. **Offline and on cheap phones.** A card that works without data, from a home-screen icon.

## 6. Product positioning

> **Dawai Card is the household's picture card for medicines — made by the family, understood by the patient, shared between helpers.**

It is not a pharmacy, not telemedicine, not a medical advisor. It never decides a dose, schedule, interaction or diagnosis; it only shows, speaks and records what the helper entered from the prescription.

## 7. Evidence that informed the design

- **Literacy:** The 2023 census reports literacy (age 10+) of about 60.65% — 68.00% male, 52.84% female, 74.09% urban, 51.56% rural ([PBS table 12](https://www.pbs.gov.pk/sites/default/files/population/2023/tables/table_12_national.pdf); see also [Dawn](https://www.dawn.com/news/1846604)). Dawn notes the census did not state its literacy criteria. Implication: pictures, colours and voice must carry the meaning; text supports.
- **Phones:** PTA-reported mobile subscriptions passed 200 million by end-2025 ([Profit](https://profit.pakistantoday.com.pk/2026/01/20/pakistans-mobile-subscriber-base-tops-200-million-by-end-of-2025-pta-data-shows/)), and 3G/4G subscriptions were about 162.6 million in October 2026 ([BOL News](https://bolnews.com/business/pakistans-mobile-subscriber-base-grows-047-to-2125-million-in-october)). Subscriptions are not people, and many households share phones — hence the shared-device privacy notes and patient mode.
- **Adherence barriers among older patients:** A 2021 cross-sectional study of 300 elderly outpatients in Badin reported cost (92.7%), long treatment duration (32.7%), forgetfulness (28%) and lack of knowledge (24%) as non-adherence factors ([DOAJ](https://doaj.org/article/0862bec4913c4165b2019524698b236b)). A study of older hypertensive patients in Pakistan describes adherence as alarmingly low ([PMC6572440](https://pmc.ncbi.nlm.nih.gov/articles/PMC6572440)). Dawai Card can help with forgetting and knowledge; it cannot help with cost and does not pretend to.
- **Family caregivers:** A 2025 qualitative study describes women family caregivers' role in older people's medicine practices in Pakistan ([PMC12605867](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12605867/)). A UK study with older British Pakistanis explores the social side of polypharmacy ([PMC10652535](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10652535/)) — diaspora, not Pakistan.
- **Pictograms:** A 2023 review found that in most included studies, adding pictograms improved comprehension of instructions, but study heterogeneity prevented a firm conclusion ([PubMed 38030546](https://www.pubmed.gov/38030546/)); another review notes studies rarely involve end users ([Leiden](https://scholarlypublications.universiteitleiden.nl/access/item%3A2941053/view)). Implication: always pair icons with words and test with real users.
- **Urdu typography:** Nastaliq needs generous line height; fixed heights clip ascenders and descenders ([W3C Urdu Layout Requirements](https://www.w3.org/TR/arab-ur-lreq/), [Android rendering write-up](https://proandroiddev.com/taming-noto-nastaliq-fixing-urdu-font-rendering-issues-in-android-c65e83b40b34)).
- **Urdu speech:** Cloud services offer ur-PK voices (e.g. [Azure](https://techcommunity.microsoft.com/t5/azure-ai/eleven-more-languages-are-generally-available-for-azure-neural/ba-p/2236871)), but whether a *device* exposes an Urdu voice to the browser varies and must be checked per phone. Implication: helper recordings come first; synthetic voice is only used when it is genuinely Urdu.

## 8. Feature prioritisation

| Priority | Feature | Why |
|---|---|---|
| Must | Guided card creation (photo + manual dose), per-medicine confirmation, picture card, patient mode with 4 actions, dose record with undo and duplicate prevention, offline | The core job |
| Must | Helper voice recording; Urdu-only speech fallback | Non-readers |
| Must | Prescription change workflow; stopped-medicine history | Prevents mixing old and new |
| Should | Handover summary, stock and refill message, expiry warning, doctor report, BP/sugar, symptoms | Real household coordination problems |
| Should | Print card, weekly chart, stickers, emergency card, backup/restore | Paper still matters; phones get lost |
| Could | Wallpaper, QR card, learning exercise, Ramadan labels, calendar export, barcode scan | Useful but secondary |
| Won't (v1) | Accounts with cloud sync, ordering, chat, AI advice, interaction checks, gamification | Safety, privacy and scope |

Note: the team asked for a role-based login screen (admin, helper, patient, doctor, pharmacist). Because v1 has no backend, it only chooses which part of the app opens on this phone; it is **not** a security boundary (see `SAFETY_AND_PRIVACY.md`).

## 9. Assumptions requiring real-world validation

1. Patients recognise their own medicine by packet photo faster than by name.
2. Four colours + sun/moon icons are understood as morning/afternoon/evening/night without explanation.
3. Helpers will spend ~2 minutes per medicine entering a card.
4. Families will actually tap "لے لی" consistently enough for the "already given" message to be trusted.
5. Helper-recorded voice notes are preferred over synthetic voice.
6. The 3-second hold to leave patient mode prevents accidental exits without trapping helpers.
7. Households will share handover summaries over WhatsApp.
8. The doctor report fits the few minutes of a typical consultation.
9. The "care day" boundary at 3 a.m. matches how families think about late-night doses.
10. Target phones render Noto Nastaliq Urdu without clipping and expose camera, microphone and storage to the browser.

**Next step for the team:** run moderated tests with at least 5 households (helper + patient), observe the first card creation and a day of use, and record findings separately from this desk research.
