# Language system

- Dictionaries: `js/lang/en.js`, `ur.js`, `ro.js`, 1,520 texts each with the same keys. English is the first language; the choice is stored on the phone.
- `t('area.key', {values})` gives the text. `tools/check-lang.mjs` fails if a key is missing in a language, unknown or not used.
- Urdu runs right to left; arrows, menu, progress and the before/after-food signs turn with it. English and Roman Urdu run left to right.
- What a person typed (names, instructions, notes) is never translated or changed. The helper can add a second name in other letters.
- An open patient screen from before this version stays in Urdu.

Nobody outside the project has checked the wording yet. Before real use a translator and a pharmacist should.
