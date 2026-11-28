# Mezgebe: Folder Plan and Task Lists

## Full folder plan

```
/                         README.md, .gitignore
/docs
  PLAN.md                 this file
  SOURCES.md              every source: URL, license, fetch date, what is used
  SCHEMA.md               DB schema (draft until approved) + transliteration table
  GRAMMAR.md              paradigms for review (Phase 2)
/pipeline                 Python ≥3.11 (tested on 3.13)
  README.md
  requirements.txt
  pytest.ini
  sources.json            source registry: id, name, url, license, approved flag
  schema.sql              SQLite schema incl. FTS5
  build_db.py             out/*.json → out/mezgebe.db (+ review_queue.csv)
  mezgebe/                shared library
    fidel.py              Ethiopic Unicode structure (consonant row × vowel order)
    normalize.py          NFC, punctuation, tokenizer, search folding
    translit.py           fidel → Latin (BM/EAE style) + ASCII search key
    numerals.py           Ethiopic numerals ↔ integers
    records.py            normalized JSON record format + validation
    fetch.py              cached, robots.txt-aware, rate-limited HTTP fetcher
  sources/                one extractor per source → out/<source>.json
    base.py               common interface
    (kidane_wold.py, dillmann.py, bible_gez_am.py, betamasaheft.py, web_misc.py, manual_pdf.py)
  ocr/                    (after the OCR decision) preprocessing + Tesseract wrapper + entry parser
  review/                 local review tool + corrections.csv (approved human fixes)
  tests/                  pytest
  raw/                    downloads + HTTP cache (gitignored)
    manual/               your own PDFs (source F)
  out/                    <source>.json, review_queue.csv, mezgebe.db
/app                      Phase 3: Expo Router app
  app/(tabs)/             ቤት, መዝገበ ቃላት, ተርጓሚ, ሰዋስው, ጨዋታ, ቅኝት
  src/db, src/engine, src/components, src/store, src/theme
  i18n/am.json, i18n/en.json
  assets/db/mezgebe.db, assets/fonts/ (Abyssinica SIL, Noto Sans Ethiopic)
```

## Phase 1 task list

| # | Task | Status |
|---|------|--------|
| 1.1 | Repo layout, docs skeleton, source registry | ✅ done |
| 1.2 | Fidel model, normalization, tokenizer, transliteration, numerals + tests | ✅ done |
| 1.3 | Draft SQLite schema with FTS5 (**awaiting your approval before it's locked**) | ✅ drafted |
| 1.4 | `build_db.py`: license gate, confidence gate → review queue, merge, FTS, counts, 20-word check | ✅ done (runs on empty data) |
| 1.5 | Cached / robots.txt / 2s rate-limited fetcher | ✅ done |
| 1.6 | Verify licenses of candidate sources, record them in SOURCES.md | 🟡 Dillmann checked (CC BY-NC-SA 4.0); others need your decisions |
| 1.7 | Source D: Online Dillmann extractor (`sources/betamasaheft_dillmann.py`) | ✅ 13,731 entries, 3,497 root families, approved and shipping. Open: 6.8k entries have no POS label (mostly verb roots → Phase 2) |
| 1.8 | Source C: parallel Ge'ez/Amharic Psalms | ✅ Ge'ez: 2,535 verses (HaCohen). Amharic: 2,130 OCR'd verses from Flad 1872, paired by Gale–Church alignment (about 86–90% correct on proper-name anchors). 112 ship now; 2,018 wait in the review queue |
| 1.9 | OCR stack | ✅ Tesseract 5.3 + tessdata_best `amh`, **fine-tuned on this book** (`flad.traineddata`): held-out character error 45.6% → 6.6%, word error 71.9% → 12.3%. Known gap: the model forgot ጀ, which barely occurs in Ge'ez training lines |
| 1.10 | Source A: Kidane Wold Kifle OCR + entry parser + confidence scoring | ⏳ needs a scan + copyright decision |
| 1.11 | Review tool (`pipeline/review/server.py`, local web page) writing `review/corrections.csv` | ✅ built and tested end to end. **2,042 items waiting for a person**: 2,018 Amharic verses, 11 Psalm numbers, 13 dictionary entries |
| 1.12 | Word-level alignment suggestions (IBM-1 style) for verse pairs | ⏳ after 1.8 |
| 1.13 | Sources E/F (web/Telegram exports, your PDFs) | ⏳ when you provide them |
| 1.14 | Phase 1 check: counts per table/source, review-queue size, 20 known words | 🟡 19/20 found (the miss is the English query "light": no English glosses yet). 13 entries in the review queue |

## Phase 2: grammar engine (done 2026-11-28)

| | |
|---|---|
| Engine | `app/src/engine` (TypeScript, shared by app and tests): verbs (I–IV × types 1–3, from Dillmann's stem labels), noun suffixes, clitic stripping, analyzer |
| Specification | `docs/GRAMMAR.md` (for your review; church book still to add). The tests read every table there |
| Tests | 17 passing: GRAMMAR.md paradigms, parity with the Python pipeline on 1,508 words, analyzer, SM-2 |
| Coverage | Analyzes 63.5% of Psalter words (`docs/engine-coverage.md`). Gaps: weak verbs, pronoun-carrying prepositions |
| Not done | Weak verbs; prepositions with suffixes (table to review); approximate Amharic sentences (need Amharic glosses); AI fallback (optional, off) |

## Phase 3: app (built; verified on web 2026-11-28)

Five tabs, word page (meanings, root family, conjugation, examples, sources), translator (Psalm match + interlinear), Psalms reader with tap-to-translate, fidel keyboard, favourites and lists, history, settings with credits, Amharic/English UI.
Verified in the browser: dictionary search (Ge'ez and transliteration), word page, translator, reader, Home. All 15 DB query paths pass `scripts/smoke-queries.mts`. **Not yet run on a phone** (needs a development build).

## Phase 4: kids (built; verified on web)

Anbessie (original SVG lion cub), 7 games, XP/levels/streaks/badges, outfits by level, PIN-locked parent/teacher page.
Verified in the browser: games hub, Quick Quiz, Sentence order. Fixed during verification: an update loop in the quiz, and low-contrast text on yellow tiles.

## Course: teaching Ge'ez (built 2026-11-28; lesson text awaiting review)

The owner's goal: *teach* the language, not only practise. The first tab is now ተማር (Learn), a path of 10 units, 18 lessons, from the fidel to reading the Psalms word by word. Each lesson has a simple or detailed reading, live tables (fidel, conjugations, noun forms, interlinear verses) and practice whose answers come from data. One star opens the next lesson; teachers can open all of them from the parent page.

| | |
|---|---|
| Lessons | `pipeline/lessons/*.md` → `grammar_lessons` (migration 002). Every word a lesson names must exist in the dictionary, or the build reports it |
| Tabs | ተማር Learn · መዝገበ ቃላት Dictionary · ተርጓሚ Translator · ልምምድ Practice (games) · ማጣቀሻ Reference (fidel chart, conjugator, Psalms, lists, settings) |
| Amharic meanings | 11,021 of 19,171 dictionary words, from Kidane Wold Kifle |
| Verified | Web: Learn path, lessons u01, u03, u06, u10, practice through to the result and unlock, Reference tab |
| To do | Owner reviews lesson text; more lessons (weak verbs, numbers in use, prayers); offline AI feasibility report; other word lists (geezorg Hiyaw-Lisan, CC BY-SA) |

## Course expanded to 137 units (2026-11-28; lesson text awaiting review)

Owner asked for at least 100 detailed units. The course now has **137 units in 9 parts, 164 lessons, 1,234 practice questions** (all built from data; checked by `scripts/smoke-queries.mts`). Outline: `docs/COURSE.md`.

| Part | Units | Source of the Ge'ez |
|---|---|---|
| 1 Script and reading | 1–14 | Unicode layout, dictionary words |
| 2 Nouns | 15–28 | dictionary (plurals from Dillmann), Psalter forms |
| 3 Pronouns and particles | 29–46 | Psalter verses (each example verified to contain the word) |
| 4 Strong verb | 47–61 | grammar engine + Kidane Wold Kifle's attested forms |
| 5 Weak verbs | 62–75 | Kidane Wold Kifle's attested ካልዓይ/ሣልሳይ (the engine does not yet do weak verbs) |
| 6 Derived stems | 76–85 | grammar engine (I–IV), Psalter |
| 7 Syntax | 86–100 | Psalter verses |
| 8 Vocabulary | 101–110 | dictionary + teaching glosses |
| 9 Reading the Psalms | 111–137 | generated from the Psalter (26 psalms, 53 lessons) |

Safeguards: `build_db.py` fails on unknown units and reports every lesson word, verse, attested form or psalm the DB lacks; `tools/check_quotes.py` lists «…» Ge'ez phrases not found in the Psalter (it caught a misquoted Ps 2:1 and Ps 90:7). Paradigm tables written from grammar knowledge carry a «ማስታወሻ ለመምህር» note for review.

Teaching glosses: `pipeline/curated/glosses.tsv` (326 words, CC BY-SA 4.0 because they adapt Kidane Wold Kifle) give short Amharic and English meanings; the dictionary's full definitions still show on each word page.

## More words and sentences (2026-11-28)

| Source | Added |
|---|---|
| Hiyaw-Lisan (GFF, CC BY-SA) | headwords and parts of speech (dictionary 19,171 → 19,876 words with Wiktionary) |
| Wiktionary via kaikki.org (CC BY-SA) | English meanings for 508 words |
| HaCohen Bible: Kings I–IV, NT letters (non-commercial notice) | 3,219 verses |
| AGE dataset (CC BY-SA; owner accepted the Amharic column) | 18,645 Ge'ez sentences, 16,362 with Amharic; 1,007 doubtful pairs (length ratio outside 0.5–2.2) keep the Ge'ez only. Shown with a "dataset translation, not yet checked" label |
| GeezSwitch (no licence; owner accepted) | 684 Ge'ez sentences |
| myorthodoxbooks.org | not used yet: scanned PDFs need Ge'ez OCR |
| Scribd | not used: login required, downloads forbidden |

The shipped DB leaves the sentence search index and token table empty (the app does not read them): 69 MB instead of 108 MB.
The translator gives an approximate Amharic sentence word by word (`app/src/engine/approximate.ts`). All emoji are replaced by
Lucide icons (`lucide-react-native`).

### OCR of myorthodoxbooks.org (2026-11-28)

27 NT books OCR'd: 540 pages, two columns split at the rule, Ge'ez and Amharic verses paired by their height on the page (OCR'd verse numerals are unreliable). 3,715 Ge'ez verses, 2,134 with Amharic. Unproofread, labelled "OCR" in the app. Still to do: the 18 church books (four columns per spread, Ge'ez paragraphs numbered in Ethiopic, Amharic in Arabic digits).

The app now deletes old content-DB copies at start-up and re-imports the bundled DB if the copy on the device is empty or broken (`app/app/_layout.tsx`).

## Phase 5 approved (2026-11-28)

The owner approved Phase 5: all 164 lessons and the 326 teaching glosses are set to `status: approved` (the app no longer
shows the draft mark). The «ማስታወሻ ለመምህር» notes in 20 lessons stay in place for a later teacher check; the jussive of
ገብረ-type verbs is still taught as Dillmann gives it (ይግበር), with Kidane Wold Kifle's ይድክም pattern noted.

## Phase 6: camera scan (started 2026-11-28)

Owner chose **tesseract.js** (Tesseract compiled to WebAssembly) with the standard `amh` model (best on printed Ge'ez in
the OCR pilot); Google ML Kit, used by most Expo OCR modules, has no Ethiopic support. Fully offline.

| | |
|---|---|
| Screen | `app/app/scan.tsx`: take a photo or choose one (`expo-image-picker`), progress bar, editable result, "Translate" opens the translator with the text (verse match, word by word, approximate Amharic) |
| Web engine | `src/ocr/OcrEngine.web.tsx`: tesseract.js in the page, engine + model served from `public/ocr/` |
| Phone engine | `src/ocr/OcrEngine.tsx`: tesseract.js in a hidden WebView; engine files bundled as assets (`assets/ocr/*.bin`, `amh.traineddata`), copied once into `<documents>/ocr/` next to a small HTML page |
| Size | ~16 MB added (model 8.4 MB, engine 2 × 3.9 MB for SIMD and non-SIMD phones) |
| Verified | Web: a scanned Mark 2 column read in 1.7 s, near-perfect; scan screen renders; translator takes the scanned text. **Not yet run on a phone** (no device/emulator here) |
| Approximate Amharic | negation now joins the verb (ዘኢሖረ → ያልሄደ, ኢሖረ → አልሄደም) |

## Anbessie redesigned and animated (2026-11-28)

New design after the owner's reference (`docs/design/anbessie-reference.webp`): orange cub, dark spiky mane with forelock,
big brown eyes, cream chest, tail tuft, waving paw. Layered SVG (tail, body, arm, head, eyes) animated with Reanimated.

| Mood | Used for | Animation |
|---|---|---|
| idle | default | breathing, blinking, tail sway |
| wave | Learn tab, Practice tab, scan start | paw waves |
| think | each question, OCR running | head tilt, thought dots |
| cheer | right answer | jump + squash, sparkles, "+10 XP" pop |
| sad | wrong answer, scan error | ears and head droop, small shake |
| celebrate | 2–3 stars at the end | big double jump, confetti |
| happy | 1 star | bounce, sparkles |
| sleep | (available) | eyes shut, floating z |

Game extras: a combo flame (×2, ×3…) for right answers in a row, in lessons and all 7 games. Outfits (scarf, crown, book)
redrawn. Animation stops when the system "reduce motion" setting is on. Preview of every mood: the `/mascot` screen.

Church-book OCR finished: 20,587 Ge'ez sentences from the printed books (hand-lettered and manuscript books are filtered
out by the quality gate). The dictionary now has 49,374 example sentences; the shipped DB is 89 MB.

### Phase 6 progress (2026-11-28, later)

- Tested on the owner's phone with Expo Go (after updating Expo Go to the SDK 58 build). Start-up now shows a
  "preparing the dictionary" screen with any error, instead of a frozen splash.
- OCR speed: photos are shrunk to 1800 px on the long side before reading (`expo-image-manipulator`), and the engine
  and model start loading when the scan screen opens.
- Sound and voice: four synthesized effects (`pipeline/tools/make_sounds.py` → `app/assets/sounds`) and spoken praise
  through the phone's text-to-speech (Amharic when the phone has an Amharic voice, else English). Settings: sound on/off,
  voice on/off.

## Phase 7: release preparation (2026-11-28)

- **About screen** (`app/about.tsx`, linked from the Reference tab). It shows:
  - purpose and version;
  - a privacy statement;
  - every data source with its licence and credit, read from the database;
  - software credits and the non-commercial notice.
- **App icon, Android adaptive icon (with monochrome), splash and favicon.** These come from the owner's Anbessie PNG, on the theme's paper colour.
- **`app.json`:**
  - description and version 1.0.0;
  - camera and photo permission texts;
  - microphone and storage permissions blocked;
  - dark splash.
- **`eas.json`:**
  - `preview` builds an installable Android APK;
  - `production` builds the store AAB.
  - Builds need the owner's Expo login.
- **Store and privacy texts:** [STORE.md](STORE.md) and [PRIVACY.md](PRIVACY.md), with draft store texts in Amharic and English.
- **Correction:** the HaCohen Bible books' credit had the Psalter's citation; it is fixed and the content DB is now `mezgebe-1.7.1.db`.
- **Owner decisions still open before a public release:**
  - a contact address for the privacy policy;
  - written permission from GeezSwitch and myorthodoxbooks, or a store build without them.

- **Rename (owner, 2026-11-28):** the app is now called ሐብል Habil, with package and bundle id `com.aklleulhabil.app` and slug and link scheme `habil`. Internal file names (`mezgebe.db`, `mezgebe-*.db`) are unchanged; the content DB is now `mezgebe-1.7.2.db` so phones receive the renamed credits.
