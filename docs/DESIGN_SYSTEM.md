# Design System

Character: calm, familiar, respectful, practical. White paper, one trustworthy green, and four time colours that mean the same thing everywhere. No gradients, glass, or decorative animation.

## Colour tokens
| Token | Value | Use | Text on it |
|---|---|---|---|
| `--green` | `#0B6B4F` | primary actions, brand, "taken" | white (6.9:1) |
| `--green-dark` | `#064733` | button depth / pressed edge | white |
| `--bg` | `#FFFFFF` | page | — |
| `--ink` | `#14231C` | primary text | — |
| `--muted` | `#4A5D54` | secondary text (7:1 on white) | — |
| `--line` | `#CFDAD4` | borders | — |
| `--surface` | `#F3F7F5` | quiet panels | ink |
| `--danger` | `#B3261E` | expired, destructive | white |
| `--warn-bg` / `--warn-ink` | `#FFF4D6` / `#5C4300` | low stock, expiring soon, "ابھی نہیں" | — |
| **Morning** صبح | `#FFC93C` | sun-rise icon | ink (dark) |
| **Afternoon** دوپہر | `#FF8C2B` | full sun icon | ink (dark) |
| **Evening** شام | `#B02E74` | sunset icon | white |
| **Night** رات | `#1D2B64` | moon icon | white |

The four time colours are used only for time. Status never relies on colour alone: every status has an icon and words (✓ "دے دی 8:05", clock "باقی", pause "ابھی نہیں", warning "میعاد ختم").

## Typography
- Urdu: **Noto Nastaliq Urdu** (bundled woff2, Arabic subset, 400/700), `line-height` ≥ 2.0; no fixed heights on text boxes; inputs use padding, not height.
- Latin and digits fall back to the system sans (Roboto on Android) via `unicode-range`, so English medicine names and numbers stay crisp.
- Base size 20 px, or 24 px in the large setting. Every other size is relative to it, so the whole app grows together.
- English and Roman Urdu pages use the system sans everywhere and tighter lines (`--lh`). Urdu names on such pages keep Nastaliq and its line height.
- English names inside Urdu are wrapped in `<bdi>`/`dir="auto"` to keep bidi order correct.

## Spacing and shape
4-px base: 4, 8, 12, 16, 24, 32. Radius 14 (buttons), 18 (cards). Content column max 600 px.

## Components
- **Button**: min-height 56 px (primary 64), icon + words, 4-px darker bottom edge for a pressable look; pressed = moves down 2 px; focus = 3-px ink outline with white gap. Variants: primary (green), secondary (white + green border), quiet (text), danger.
- **Time chip**: icon + label (+ time) on its band colour — identical in card, form, print, sticker, wallpaper, learning test, calendar title.
- **Medicine tile**: band strip on the right, photo 96 px (patient mode 200 px), name, dose (largest), food icon + words, status.
- **Choice tiles** (type, food, periods): large radio/checkbox cards with icon; selected = green border + tick.
- **Progress**: 6 numbered segments + "مرحلہ 2 از 6".
- **Sheet / dialog**: bottom sheet on phones; focus trapped; Back closes it.
- **Toast**: short confirmation ("محفوظ ہو گیا") in an `aria-live` region.
- **Empty state**: illustration + one sentence + one action.
- **Error state**: red border + icon + message tied with `aria-describedby`.
- **Loading**: skeleton text "ایک لمحہ…" with spinner that respects reduced motion.
- **Speaker and globe buttons**: 48 px high, always together at the end of the top bar (left in Urdu, right in English and Roman Urdu). The globe opens the three languages, each written in its own script.
- **Project Mode badge**: small purple label with the principle's number and name on major components when enabled.

## Direction
The layout uses logical properties (`inline-start`, `inline-end`), so it turns around with `dir`. Arrows and the before/after food pictures are mirrored with it. Order of time is therefore always the reading direction.

## Icons (original SVG, `js/icons.js`)
Sun-rise, sun, sunset, moon; plate (before/after/neutral sequences read right-to-left); glass of water; tablet, capsule, syrup bottle, dropper, inhaler, tube, syringe; speaker, mic, camera, tick, clock, pause, help, phone, print, share, QR, calendar, shield, stethoscope, family, box, gear, back, close, plus, edit, trash, warning.

## Print and image layouts
Canvas drawings use the same tokens: brand bar with the four-colour stripe, band headers, 4-px rounded photo frames, dose in bold sans. Sizes: card 1240 px wide (A4 @150 dpi), stickers A4 @200 dpi (2×5 labels), weekly chart A4 landscape @200 dpi, wallpaper 1080×2400 with the top 30 % left empty for the clock, emergency card 1012×638 (credit-card ratio), QR card 1080×1350.

## Motion
Only feedback: the tick pops in (200 ms), buttons press. `prefers-reduced-motion` removes it.

## Text sizes
Two sizes (عام / بڑا) switch all tokens at once; patient mode defaults to large type for medicine and buttons.
