# Information Architecture

Organised around household tasks, not data types.

```
Login (#/login)
│
├── Helper / Admin
│   ├── گھر — Home (#/home)
│   │     purpose · 3 steps · DEMO card · today's status per patient · medicines waiting for confirmation
│   ├── کارڈ بنائیں — Create (#/create/1..6 → #/confirm/:pid → done)
│   ├── میرے کارڈ — My Cards (#/cards)
│   │     └── Patient card (#/card/:pid)
│   │           ├── Medicine detail (#/med/:id) — edit · stock · packets · stop · history
│   │           ├── Today (#/today/:pid) · Handover (#/handover/:pid)
│   │           ├── Stopped medicines (#/stopped/:pid)
│   │           └── Patient info (#/patient-info/:pid) — name · photo · emergency · delete
│   ├── اور سہولتیں — More (#/more)
│   │     ├── یاد دہانی  Reminders (#/reminders) · Today schedule · Missed history (#/missed/:pid)
│   │     │              · Learning exercise (#/learn/:pid) · Ramadan labels (#/ramadan/:pid)
│   │     ├── حفاظت     Expiry (#/expiry) · Stock & batches (#/stock/:pid) · Barcode (#/scan)
│   │     │              · Official resources (#/verify)
│   │     ├── ڈاکٹر     Prescriptions (#/rx/:pid) · New prescription (#/rx-new/:pid)
│   │     │              · Doctor report (#/report/:pid) · BP & sugar (#/readings/:pid) · Symptoms (#/symptoms/:pid)
│   │     └── پرنٹ اور گھر والے  Weekly chart (#/weekly/:pid) · Handover · WhatsApp summary (#/summary/:pid)
│   │                    · Stickers (#/stickers/:pid) · Wallpaper (#/wallpaper/:pid) · Emergency (#/emergency/:pid)
│   │                    · QR card (#/qr/:pid) · Backup (#/backup)
│   ├── Settings (#/settings) · About & limits (#/about)
│   └── Admin only: Admin (#/admin) · Team audio studio (#/audio-studio)
│
├── Patient mode (#/patient) — locked; 4 actions; help sheet
├── Doctor view (#/doctor) → report / readings / prescriptions (read-only)
└── Pharmacist view (#/pharmacist) → stock / expiry / resources (read-only)
```

## Navigation rules
- Bottom bar (helper): **کارڈ بنائیں** (largest, filled), **میرے کارڈ**, **اور سہولتیں** — exact labels, same position on every helper screen.
- Top bar: back arrow at the start (right side in Urdu), screen title, then the language and speaker buttons always in the same place at the end (left side in Urdu). In English and Roman Urdu the sides are swapped.
- "More" shows the four groups; a patient picker at the top decides which patient the tools open for (remembered).
- Advanced tools are never on the Home screen; they appear when a card exists.
- Patient mode hides all navigation; Back returns to patient mode.

## Content priority on a medicine tile
photo → dose (largest) → name → food → time → status → labels (نئی/بدلی, expired, low stock).
