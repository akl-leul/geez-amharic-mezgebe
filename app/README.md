# መዝገበ Mezgebe: the app

Expo SDK 58 · Expo Router · TypeScript (strict) · expo-sqlite · Zustand. Works fully offline.

## Run

```powershell
cd D:\habil_geez\app; npm install
```
```powershell
npx expo start          # phone: needs a development build for expo-sqlite FTS5 (npx expo run:android)
```
```powershell
npm run web             # quick look in a browser (http://localhost:8081)
```

The dictionary ships as `assets/db/mezgebe.db`, copied from `pipeline/out/mezgebe.db` after `python pipeline/build_db.py`.
When you ship a new content DB, bump `CONTENT_DB` in `app/_layout.tsx` so phones replace their copy.

## Check

| Command | What |
|---|---|
| `npm test` | Grammar engine against `docs/GRAMMAR.md`, parity with the Python pipeline, analyzer, SM-2 |
| `npm run typecheck` | App + Node-side (tests, scripts) |
| `npx expo lint` | Lint |
| `npm run engine:coverage` | How much of the Psalter the engine explains → `docs/engine-coverage.md` |
| `npx tsx scripts/smoke-queries.mts` | Runs every DB query the screens and games use against the real DB |

## Layout

| Path | |
|---|---|
| `app/(tabs)/` | ተማር Learn (`index`) · መዝገበ ቃላት Dictionary · ተርጓሚ Translator (+ scan entry) · ልምምድ Practice (`games`) · ማጣቀሻ Reference (`grammar`) |
| `app/learn/[slug]` | One lesson: reading (simple/detailed), then practice, stars, unlock. The Learn tab groups 137 units into 9 parts |
| `src/learn/exercises.ts` | Builds a lesson's questions from data (fidel layout, dictionary, grammar engine) |
| `app/word/[id]`, `app/psalms/[n]`, `app/kids/[game]`, `app/parent`, `app/settings`, `app/lists` | other screens |
| `src/engine/` | Grammar engine (pure TS, no React): fidel, normalization, transliteration, verbs, nouns, analyzer |
| `src/db/content.ts` | Queries on the bundled dictionary (FTS5 on phones, LIKE fallback on web) |
| `src/db/user.ts` | The learner's own data in `user.db`: favourites, lists, history, XP/streaks/badges, SM-2 cards |
| `src/games/` | The seven kids' games and their data (all from real data) |
| `src/components/` | UI kit, fidel keyboard, interlinear view, conjugation table, Anbessie (SVG mascot) |
| `i18n/am.json`, `i18n/en.json` | Every UI string (Amharic default) |
| `src/theme/tokens.ts` | Colours (light / dark / high contrast), sizes, fonts |

## Known limits

* **Web preview only:** the browser's SQLite storage lets one tab open the database at a time. A second tab shows an error. Phones are not affected.
* **Amharic meanings** come from Kidane Wold Kifle for 11,021 of 19,171 words; the rest show Dillmann's Latin. Lesson text is a **draft** until a teacher approves it.
* **New content DB:** bump `CONTENT_DB` in `app/_layout.tsx` with every rebuilt DB, *after* copying it to `assets/db/`. On web, a stale copy can stay in the browser's storage; clear the site data to reload it.
* **Amharic Psalm verses are OCR.** Only reviewed or high-confidence ones are bundled, marked "not yet proofread".
* **Engine:** strong triradical verbs only (weak verbs show no table); Psalter coverage is in `docs/engine-coverage.md`.
* **Tracing:** accepts any tracing with enough ink; stroke accuracy isn't scored. **No sound effects** yet. Anbessie is animated SVG (Reanimated), not Lottie.
