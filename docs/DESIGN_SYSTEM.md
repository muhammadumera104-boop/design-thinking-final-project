# Design system

Calm Clinical Green on warm ivory. The four times of day are the only strong colours. Everything is in `style.css`; tokens stand at the top.

## Colour

| Token | Value | Use | Measured contrast |
|---|---|---|---|
| `--primary` | #19745A | main action | white on it 5.7:1 |
| `--forest` | #123D35 | headings, Listen | white on it 12:1 |
| `--primary-tint` | #E7F0E9 | quiet areas | secondary text 5.0:1 |
| `--bg` | #F7F5EF | page | text 13.7:1 |
| `--text` / `--muted` | #202923 / #5A6860 | text | 13.7:1 / 5.4:1 on ivory |
| `--accent` | #DDA65A | current step, sound playing, sample label | dark text 6.6:1 |
| `--success` `--danger` `--warn` | #18794E #B42318 #946200 | status, always with an icon and a word | warning 5.2:1 on white |
| `--line-strong` | #7F8F86 | edges of buttons and boxes | 3.1:1 on ivory |

The brief's secondary text colour #65736B was darkened slightly to #5A6860 so that it stays readable on the tinted areas too.

| Time | Colour | Text | Contrast |
|---|---|---|---|
| Morning | #FFC93C | dark | 9.8:1 |
| Afternoon | #FF8C2B | dark | 6.4:1 |
| Evening | #B02E74 | white | 6.0:1 |
| Night | #1D2B64 | white | 13.3:1 |

## Type
Geist for Latin letters, Noto Nastaliq Urdu for Urdu. Both are in the app and under the SIL Open Font License. Base size: 18 px in English and Roman Urdu, 20 px in Urdu and on the patient screen; "Large" is 22 or 24 px. Nastaliq gets tall lines through `--lh`; Latin text uses 0.72 of it.

## Shape, depth, space
Radius 10, 14, 22, 32. Three soft shadows. Cards have no border; an edge usually means "you can press or type here". Main buttons are pills at least 56 px high; every other target is at least 44 px.

## Components
Day strip (`dayStrip` in `js/views/parts.js`), patient card, medicine row, stat, feature row, stepper, note, attention list, sheet, toast, voice player, empty state. One icon set (`js/icons.js`), no emoji.

## Motion
Short changes of colour and position after a press, a tick after "Taken", bars while a voice plays. `prefers-reduced-motion` switches them off.
