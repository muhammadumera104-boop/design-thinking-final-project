# Feature inventory

All of these existed before the redesign and still work at the same address.

| Area | Routes |
|---|---|
| Making and confirming | `create/1` to `create/6`, `create/review`, `confirm/…` |
| Cards | `cards`, `card/…`, `med/…`, `stopped/…`, `patient-info/…` |
| Every day | `today/…`, `patient`, `reminders`, `missed/…`, `handover/…`, `learn/…`, `ramadan/…` |
| Safety | `expiry`, `stock/…`, `emergency/…`, `scan`, `verify` |
| Doctor | `rx/…`, `rx-new/…`, `report/…`, `readings/…`, `symptoms/…`, `weekly/…`, `doctor`, `pharmacist` |
| Print and share | card print, WhatsApp picture, `summary/…`, `stickers/…`, `wallpaper/…`, `qr/…` |
| App | `login`, `home`, `more`, `settings`, `backup`, `about`, `admin`, `audio-studio` |

New: `login/…` (a login for each role), `welcome` (public first page), `problems` (public list of 35 problems), first guidance on the patient screen, voice player, optional name in other letters, day strip.

Storage is unchanged: IndexedDB `dawai-card`, version 1. One optional field was added to a medicine (`labels`), so no migration was needed. Records without it open, show and save normally (tested).
