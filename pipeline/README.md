# መዝገበ • Data Pipeline Guide (`/pipeline`)

This directory contains the Python data acquisition, parsing, OCR, alignment, and SQLite compilation pipelines for **Mezgebe**.

---

## 🏗️ Architecture & Dataflow

```text
sources (Web / Scanned PDF / XML / TSV)
       │
       ▼
pipeline/sources/<source_id>.py ──► pipeline/out/<source_id>.json
                                              │
                                              ▼
                                     pipeline/build_db.py
                                              │
                     ┌────────────────────────┴────────────────────────┐
                     ▼                                                 ▼
          License Allow-list Check                          Uncertain / OCR Items
           (pipeline/sources.json)                          (pipeline/out/review_queue.csv)
                     │                                                 │
                     ▼                                                 ▼
             Passed Records                                 Local Human Review Web App
                     │                                      (pipeline/review/server.py)
                     │                                                 │
                     │◄──────── corrections.csv ───────────────────────┘
                     ▼
          pipeline/out/mezgebe.db
                     │
                     ▼
          app/assets/db/mezgebe.db
```

---

## 📋 Script Inventory, Inputs & Outputs

| Script | Purpose | Primary Inputs | Primary Outputs |
|---|---|---|---|
| `build_db.py` | Compiles production SQLite DB from extracted source JSON | `out/*.json`, `sources.json`, `review/corrections.csv` | `out/mezgebe.db` |
| `review/server.py` | Local web application for reviewing low-confidence OCR lines | `out/review_queue.csv` | `review/corrections.csv` |
| `sources/betamasaheft_dillmann.py` | TraCES Dillmann Lexicon TEI-XML parser | `raw/dillmann/` repo clone | `out/betamasaheft_dillmann.json` |
| `sources/kidane_wold.py` | Kidane Wold Kifle typed glosses parser | `raw/kidane_wold/` xlsx | `out/kidane_wold.json` |
| `sources/hacohen_psalter.py` | HaCohen 151 Psalms scraper & versification mapper | Web (`robots.txt` compliant) | `out/hacohen_psalter.json` |
| `sources/age_dataset.py` | Ademtew & Birbo parallel corpus parser | `raw/age_dataset/` | `out/age_dataset.json` |
| `sources/hiyaw_lisan.py` | Hiyaw-Lisan 9,856 wordlist parser | `raw/hiyaw_lisan/` | `out/hiyaw_lisan.json` |
| `sources/flad_amharic.py` | Flad 1872 parallel Amharic Psalter OCR extractor | `raw/flad1872/` page images | `out/flad1872_amharic.json` |
| `sources/myob.py` | Orthodox New Testament PDF OCR extractor | `raw/myob/` PDFs | `out/myob.json` |
| `ocr/flad_gt.py` | Generates line-by-line ground truth pairs for Tesseract | Flad scans + HaCohen text | `ocr/ground_truth/` |
| `ocr/flad_train.py` | Fine-tunes Tesseract LSTM model on 1872 print | Ground truth box/tiff pairs | `ocr/models/flad.traineddata` |
| `tools/extract_100k_words.py`| Expands lexical vocabulary past 100k words | `out/mezgebe.db` | Augmented SQLite tables |
| `tools/add_derived_nominal_forms.py`| Generates construct states & derived noun paradigms | `out/mezgebe.db` | Populates `forms` table |
| `tools/benchmark_search.py` | Measures FTS5 query latency | `out/mezgebe.db` | Benchmark latency logs |

---

## 🔍 OCR Configuration & Settings

- **Tesseract Version:** Tesseract 5.3+
- **Model Files:** Kept in `pipeline/raw/tessdata/` (`amh`, `Ethiopic` from `tessdata_best`, and fine-tuned `flad.traineddata`).
- **Page Segmentation Modes:**
  - `PSM 6` (Single uniform block of text) for columns.
  - `PSM 1` (Automatic page segmentation with OSD) for full liturgical spreads.
- **Image Binarization:** OpenCV adaptive thresholding with morphological deskewing.

---

## ✍️ How to Add a New Data Source

1. Register the new source in [`pipeline/sources.json`](sources.json):
   ```json
   {
     "my_new_source": {
       "name": "Title of the Work",
       "license": "CC BY-SA 4.0",
       "approved": true,
       "attribution": "Author, Publisher, Year"
     }
   }
   ```
2. Create an extractor in `pipeline/sources/my_new_source.py` subclassing `sources.base.Extractor`:
   ```python
   from sources.base import Extractor
   from mezgebe.records import SourceFile, LemmaRecord

   class MyNewExtractor(Extractor):
       source_id = "my_new_source"

       def extract(self) -> SourceFile:
           records = []
           # Parse data and construct LemmaRecord or SentenceRecord objects
           return SourceFile(source_id=self.source_id, lemmas=records)
   ```
3. Run the extractor:
   ```bash
   python -m sources.my_new_source
   ```
4. Rebuild the database:
   ```bash
   python build_db.py
   ```

---

## 🧑‍💻 The Review Workflow

When OCR confidence falls below the acceptance threshold (default `0.90`), records are diverted to `out/review_queue.csv`.

1. Launch the inspection web server:
   ```bash
   python review/server.py
   ```
2. Open **`http://127.0.0.1:8765`** in your browser.
3. Review parallel verse alignments, OCR character mistakes, and lemma definitions:
   - **Ctrl + Enter:** Save correction and advance.
   - **Alt + R:** Reject bad OCR line.
   - **Alt + S:** Skip item.
   - **Alt + F:** On-screen fidel virtual keyboard.
4. Decisions are automatically saved to `review/corrections.csv` and applied upon the next run of `build_db.py`.
