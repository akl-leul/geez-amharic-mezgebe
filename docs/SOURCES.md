# Sources

The machine-readable registry is [`pipeline/sources.json`](../pipeline/sources.json). `build_db.py` ships a source only when `approved: true` and its license is on the allow-list. Everything starts **unapproved**.

| ID | Source | Type | License status | Fetched | Used for | Shipped? |
|----|--------|------|----------------|---------|----------|----------|
| `kidane_wold` | Kidane Wold Kifle, *መጽሐፈ ሰዋስው ወግስ ወመዝገበ ቃላት ሐዲስ* (1948 E.C.). Typed glosses from the Ge'ez Frontier Foundation archive: https://github.com/geezorg/data/tree/master/geez/kidane-wolde-kifle | xlsx (typed text, **not OCR**) | **CC BY-SA 4.0** (GFF archive). Author d. 1944 G.C. Editor Desta Tekle Wold's own contributions have uncertain status | 2026-11-28 | 13,027 entries: Amharic meanings (attached to Dillmann words where the headword matches), 1,302 verbs with their attested ቀዳማይ/ካልዓይ/ሣልሳይ forms | ✅ approved 2026-11-28 |
| `dillmann_pdf` | Dillmann, *Lexicon Linguae Aethiopicae* (1865) | Scanned PDF → OCR | public domain (print) | – | Fallback only | ❌ (not needed yet) |
| `betamasaheft_dillmann` | Online Lexicon Linguae Aethiopicae (TraCES / Beta maṣāḥǝft). Data: https://github.com/BetaMasaheft/DillmannData · site: https://betamasaheft.eu/Dillmann/ | TEI-XML, one file per entry | **CC BY-NC-SA 4.0**, stated in every entry file (checked 2026-11-27). The package metadata says GNU-LGPL; we follow the more specific per-file statement | 2026-11-27: full repo archive, branch `main` @ 67ce9bd (13,731 entries) | Headwords, root families, POS, gender, plurals, Latin glosses, citations, quoted Ge'ez phrases, cross-references | ✅ approved 2026-11-27 |
| `hacohen_psalter` | Ethiopic Psalter (መዝሙረ ዳዊት), Ludolf ed. 1701, digitized by Ran HaCohen: https://www.tau.ac.il/~hacohen/Biblia.html | HTML, one page per psalm, in two numberings (Rahlfs 2024 and Ludolf) | **Non-commercial with notice**: "© Ran HaCohen", free to use, copy and distribute for any non-commercial purpose if the notice is kept (checked 2026-11-27) | 2026-11-27: 151 psalms × 2 numberings (302 pages, 10 s crawl delay) | 2,535 Ge'ez verses (Ps 1–151), Ludolf ↔ Rahlfs verse map, real example verses for Dillmann's Psalm citations | ✅ approved 2026-11-27 |
| ~~CrossWire `Geez` SWORD module~~ | Same text as above | SWORD zText | same licence | 2026-11-27 | **Rejected**: KJV versification truncates the Psalter to 1,728 verses (e.g. Ethiopic Ps 9 cut at verse 20 of 39) | ❌ not used |
| `flad1872_amharic` | *Psalterium Davidis aethiopice et amharice*, ed. J. M. Flad, Basel 1872 (Ge'ez + Amharic on facing pages). Scan: ULB Bonn, urn:nbn:de:hbz:5:1-8993, via IIIF | OCR of 396 page images | **public domain** (1872 print, editor d. 1915; scans of PD works carry no new rights under § 68 UrhG). The library's own rights statement is unverified (its web page has a bot check, and the manifest states no licence) | 2026-11-27 | 2,130 Amharic verse translations paired to the Ge'ez Psalter. **OCR, unreviewed**: 112 ship now, 2,018 are in the review queue | ✅ (OCR text flagged `reviewed = 0`) |
| `bible_gez_am` | Ge'ez + Amharic Bible / Psalms / ውዳሴ ማርያም / ቅዳሴ | HTML/PDF | **unverified** per edition. Modern Amharic translations likely copyrighted | – | Parallel verse pairs | ❌ |
| `age_dataset` | AGE: Amharic, Ge'ez and English parallel dataset (Ademtew & Birbo 2024): https://github.com/HenokB/AGE-Dataset | JSON (gez, amh, eng) | **CC BY-SA 4.0** (README, checked 2026-11-28). **Owner decision 2026-11-28:** use all three columns, accepting that the Amharic column is a modern Amharic Bible translation whose rights the dataset authors may not hold | 2026-11-28 | 18,645 Ge'ez sentences (17,369 with Amharic, most with English), incl. 1,282 Jubilees verses; example sentences | ✅ approved 2026-11-28 |
| `web_misc` | Sites, blogs, Telegram exports you provide | HTML/text | per item | – | Vocabulary, examples, grammar tables | ❌ |
| `manual` | Your PDFs in `pipeline/raw/manual/` | PDF | per file | – | Anything | ❌ |
| `hiyaw_lisan` | Hiyaw-Lisan (ሕያው ልሳን) Ge'ez word list, 2007, GFF data archive: https://github.com/geezorg/data/blob/master/geez/Hiyaw-Lisan-20070905.txt | TXT word list (word + grammar label) | **CC BY-SA 4.0** (GFF archive LICENSE.md, checked 2026-11-28) | 2026-11-28 | 9,856 words, no meanings: new headwords, parts of speech for words that had none (exact spelling only) | ✅ approved 2026-11-28 |
| `wiktionary` | English Wiktionary, Ge'ez entries, via kaikki.org (Wiktextract, dump 2026-10-01) | JSONL | **CC BY-SA 4.0** | 2026-11-28 | 524 entries: English meanings (`meaning_en`, credited to Wiktionary), 52 new words | ✅ approved 2026-11-28 |
| `hacohen_bible` | Ethiopic Bible digitized by Ran HaCohen: Kings I–IV (Dillmann's ed.), NT letters 1–2 Thess., 1–2 Tim., 1–2 Pet., 1–3 John (Platt's ed.) | HTML, one page per chapter | **Non-commercial with notice** (site-wide, same as the Psalter) | 2026-11-28 | Example sentences for dictionary words | ✅ approved 2026-11-28 |
| `geezswitch` | GeezSwitch language-ID data (Gaim, Yang & Park, LREC 2022), Ge'ez samples: https://github.com/fgaim/GeezSwitch-data | TSV | **No licence** (collected from the internet; authors claim no copyright). **Owner decision 2026-11-28:** use it; licence id `owner-accepted-unlicensed`. Remove if a rights holder objects | 2026-11-28 | 684 Ge'ez sentences not already in AGE (no translations) | ✅ owner-accepted |
| `myob` | Ge'ez–Amharic New Testament (Ethiopian Orthodox Tewahedo Church edition), scans from https://myorthodoxbooks.org/geez/ | Scanned PDF → OCR (Tesseract `amh`, column split + verse pairing by position, `pipeline/ocr/myob.py`) | **No rights statement.** Owner decision 2026-11-28: use it (`owner-accepted-unlicensed`) | 2026-11-28: 45 PDFs; NT books OCR'd (540 pages) | 3,715 Ge'ez verses, 2,134 with Amharic (length-checked). **Unproofread OCR**, labelled in the app. The 18 church books (ግጻዌ, ሰዓታት, ውዳሴ ማርያም …) are downloaded but not yet OCR'd: two-page spreads with four columns need their own layout step | ✅ owner-accepted (NT only) |
| ~~Scribd~~ | https://www.scribd.com/document/718424780/GEEZ-G-4 | – | Login required; Scribd's terms forbid automated download | – | Not used. If the owner has access, put the PDF in `pipeline/raw/manual/` | ❌ |
| `mezgebe_glosses` | Mezgebe teaching glosses, `pipeline/curated/glosses.tsv` | TSV written for the course | **CC BY-SA 4.0**: short meanings adapted from Kidane Wold Kifle's definitions | 2026-11-28 | 326 short Amharic/English meanings (`kid_meaning_am`, `meaning_en`), each row a draft until reviewed | ✅ |
| `rule-engine` | Mezgebe grammar engine (Phase 2) | generated | own work | – | Transliteration, generated forms | ✅ |

## Fetch policy
- `robots.txt` is checked before every host. Disallowed URLs are never fetched.
- One request every **2 s** or slower per host.
- Every response is cached in `pipeline/raw/cache/`, so each page is fetched only once.
- The User-Agent is generic (`MezgebePipeline/0.1`) and contains no personal details.

## Open questions for the owner
1. ~~Kidane Wold Kifle~~ **Decided 2026-11-28:** use GFF's typed glosses (CC BY-SA 4.0); no OCR needed.
5. ~~ShareAlike conflict~~ **Decided 2026-11-28: separate fields.** Kidane Wold Kifle (CC BY-SA 4.0) and Dillmann (CC BY-NC-SA 4.0) can't be relicensed together, so `mezgebe.db` is a **collection**: each field stays under the licence of the source it names (`lemmas.meaning_am_source`, `meaning_en_source`, `forms.source_id`, `senses.source_id`, and so on, migration 003). `lemmas.license` is the licence of the entry itself (headword, POS, root, grammar). The notice is in `db_meta.license_notice` and the app's Settings → Credits; the word page names whose meaning it shows. A test (`test_attached_meaning_keeps_its_own_source`) keeps it that way.
2. ~~**Online Dillmann**~~ **Decided 2026-11-27: accepted.** For the record: shipping it means (a) the app must stay non-commercial (no paid tier and no ads; your brief already rules these out for the kids' area), (b) the app must credit TraCES / Hiob-Ludolf-Zentrum, Hamburg, and (c) `mezgebe.db`, or at least the parts derived from Dillmann, must be released under CC BY-NC-SA 4.0. Note also that the glosses are **Latin only**, so it provides structure (headwords, plurals, citations), not Amharic meanings. The package metadata saying LGPL conflicts with this; if you want certainty, ask the project (Hiob-Ludolf-Zentrum, Univ. Hamburg) to confirm.
3. ~~Amharic Psalms~~ **Decided 2026-11-27:** OCR of Flad's 1872 Ge'ez–Amharic Psalter (`flad1872_amharic`).
4. ~~Psalter licence~~ **Approved 2026-11-27.**

## Obligations from approved sources

**Online Dillmann (CC BY-NC-SA 4.0)**, accepted 2026-11-27:
- **Non-commercial.** The whole app stays free, with no ads and no paid features.
- **Attribution.** The app's About screen must show `sources.attribution`: *Lexicon Linguae Aethiopicae (A. Dillmann, 1865), digital edition by the TraCES project (ERC Grant 338756), Hiob-Ludolf-Zentrum für Äthiopistik, Universität Hamburg. CC BY-NC-SA 4.0. https://betamasaheft.eu/Dillmann/*
- **ShareAlike.** `mezgebe.db` content derived from Dillmann is released under CC BY-NC-SA 4.0, and the app's licence notice must say so.

**Ethiopic Psalter (© Ran HaCohen, non-commercial with notice)**, approved 2026-11-27:
- **Non-commercial.** Already required by Dillmann.
- **Notice.** The © Ran HaCohen copyright and permission notice (`sources.attribution`) must appear wherever the Psalter text is shown or distributed: the About screen and the book reader.

**Flad 1872 Amharic Psalter (public domain, OCR)**:
- Credit the edition and the Bonn scan (`sources.attribution`), and say the text is OCR. Show a "not yet proofread" mark on any translation with `reviewed = 0`.

**Kidane Wold Kifle glosses (CC BY-SA 4.0)**, approved 2026-11-28:
- **Attribution.** The About screen shows `sources.attribution` (Kidane Wold Kifle; Ge'ez Frontier Foundation, data.geez.org).
- **ShareAlike.** Our edits to the glosses (stripped labels such as «ዝኒ ከማሁ») are CC BY-SA 4.0, kept in fields marked `kidane_wold`, never merged into Dillmann's text.
