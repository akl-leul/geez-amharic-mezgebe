# Mezgebe data pipeline

Turns dictionary, Bible and liturgy sources into one offline SQLite file for the app.

```
sources (web / PDF / OCR) ──► sources/<id>.py ──► out/<id>.json ──► build_db.py ──► out/mezgebe.db
                                                                    │
                                                                    ├─ license gate (sources.json)
                                                                    ├─ human fixes  (review/corrections.csv)
                                                                    └─ low confidence ─► out/review_queue.csv
```

## Setup (Windows / PowerShell)

Requires Python ≥ 3.11 (tested on 3.13).

```powershell
cd pipeline
python -m pip install -r requirements.txt
$env:PYTHONUTF8 = "1"
```

OCR stages need **Tesseract 5** (found at `C:\Program Files\Tesseract-OCR`). Models live in `raw/tessdata/` (`amh`, `Ethiopic` from tessdata_best, plus our `flad`), so the install itself is never modified. A copy of the fine-tuned model is kept in `ocr/models/flad.traineddata`.

## Commands

| Command | What it does |
|---|---|
| `python -m pytest -q` | Unit + integration tests |
| `python build_db.py` | Shippable DB: only approved, licensed sources → `out/mezgebe.db` |
| `python build_db.py --dev` | Includes unverified sources → `out/mezgebe.dev.db`. For your review only, **never ship** |
| `python build_db.py --threshold 0.9` | Change the confidence cut-off for the review queue |
| `python tools/translit_table.py` | Regenerate the transliteration table for docs/SCHEMA.md |
| `python -m sources.betamasaheft_dillmann --all` | Dillmann lexicon from the repo archive in `raw/dillmann/` |
| `python -m sources.hacohen_psalter` | Ge'ez Psalter (Rahlfs + Ludolf numbering). Pages are cached |
| `python -m ocr.flad_gt` | Training lines from Flad's Ge'ez pages, paired with HaCohen's verified text |
| `python -m ocr.flad_train --iterations 6000` | Fine-tune `amh` into `flad.traineddata` and print held-out error rates |
| `python -m sources.flad_amharic` | OCR Flad's Amharic pages and pair them with the Ge'ez verses (Gale–Church) |
| `python -m sources.kidane_wold` | Kidane Wold Kifle's typed glosses (GFF xlsx) → Amharic meanings and attested verb forms |
| `python tools/word_check.py ቤት ቆመ …` | Before using words in a lesson: found?, attested forms, meaning |
| `python tools/lesson_batch.py batch.txt` | Write several lessons from one batch file (`@@@ unit order name \| title_am \| title_en`) |
| `python tools/gen_reading_units.py` | Regenerate Part 9 (reading the Psalms) from the Psalter |
| `python tools/check_quotes.py` | List «…» Ge'ez phrases in lessons that are not in the Psalter |
| `python tools/course_outline.py` | Write docs/COURSE.md (outline + status) |
| `python review/server.py` | **Review tool** at http://127.0.0.1:8765 (see below) |

`build_db.py` prints row counts per table, counts per source (new / merged / held for license / sent to review), the review-queue size, and results for each word in `check_words.txt`.

## Reviewing

```powershell
cd D:\habil_geez\pipeline; python review/server.py
```

Open http://127.0.0.1:8765. The tool runs on your machine only and sends nothing anywhere. It shows everything in `out/review_queue.csv` in three lists:

| List | What you see | What you can do |
|---|---|---|
| **Amharic verses** | The printed lines from the 1872 scan, the OCR text, and the paired Ge'ez verse with the verses before and after it | Correct the text to match the print. Move the pairing with ◀ −1 / +1 ▶ or type refs (`PSA 22:1; PSA 22:2`). Save, reject, or skip |
| **Psalm numbering** | A Ge'ez verse whose printed number breaks the sequence, with the suggested number | Accept the suggestion, keep the printed number, or type another |
| **Dictionary** | A Dillmann entry with an odd headword or no text | Fix the headword, approve, or reject |

Keys: **Ctrl+Enter** save and go to the next item · **Alt+R** reject · **Alt+S** skip · **Alt+F** fidel picker (for PCs without an Ethiopic keyboard).

Decisions go to `review/corrections.csv` (one row per change). `python build_db.py` applies them: approved and fixed items ship with confidence 1.0, and translations get `reviewed = 1`. Restart the server after a rebuild to load the new queue (reviewed items leave it).

## Layout

| Path | Purpose |
|---|---|
| `mezgebe/fidel.py` | Ethiopic Unicode structure: consonant row × vowel order |
| `mezgebe/normalize.py` | NFC, punctuation, tokenizer, homophone-folded search key |
| `mezgebe/translit.py` | Fidel → Latin (BM/EAE) and ASCII search key |
| `mezgebe/numerals.py` | ፩ ፪ … ፻ ፼ ↔ integers |
| `mezgebe/records.py` | JSON format every extractor writes, plus validation |
| `mezgebe/fetch.py` | Polite fetcher: robots.txt, ≥2 s/host, permanent disk cache |
| `mezgebe/search.py` | Reference search logic, to be mirrored by the app |
| `lessons/uNN-lM-*.md` | The course: a header, then `::: simple`, `::: detailed` (and `-en`) bodies and an `::: exercises` spec. Set `status: approved` in the header after review. Parsed by `mezgebe/lessons.py`; `build_db.py` loads them and lists any `[[word]]` the dictionary lacks |
| `lessons/units.json` | Course outline: parts and units |
| `curated/glosses.tsv` | Short teaching meanings (headword, pos, gloss_am, gloss_en, basis, status) |
| `sources/` | One extractor per source (added once each source is approved) |
| `sources.json` | Registry: license + `approved` flag per source |
| `review/server.py`, `review/index.html` | Local review tool |
| `review/corrections.csv` | Your approve / fix / reject decisions (`source_id,ref,action,field,value`; several rows per item allowed; fields: `text`, `targets`, `verse`, `headword_gez`, …) |
| `ocr/` | `flad_gt.py` (training lines), `flad_train.py` (fine-tuning), `layout.py` (lines + verse starts), `models/flad.traineddata` |
| `raw/` | Downloads and cache (gitignored). Put your PDFs in `raw/manual/` |
| `out/` | Per-source JSON, `review_queue.csv`, `mezgebe.db` |

## Writing a source extractor

Subclass `sources.base.Extractor`, implement `extract()`, and return a `records.SourceFile`. Copy what the source says, set `confidence` (1.0 for structured data, the OCR score otherwise), and put a `ref` on every record (page, URL or ID) so a reviewer can find the original. **Never fill in meanings that the source doesn't contain.**
