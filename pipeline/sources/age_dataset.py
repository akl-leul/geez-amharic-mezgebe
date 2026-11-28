"""AGE: Amharic, Ge'ez and English parallel dataset (Ademtew & Birbo, AfricaNLP 2024).
https://github.com/HenokB/AGE-Dataset — README: "licensed under a Creative Commons Attribution-ShareAlike 4.0
International License" (checked 2026-11-28).

  AGE.json     17,516 rows {gez, amh, eng}: Bible verses (no book/verse references in the data)
  Kufale.json   1,282 rows {gez, eng}: the Book of Jubilees (መጽሐፈ ኩፋሌ)

The Amharic column is a modern Amharic Bible translation; the owner chose to use it on the dataset's CC BY-SA
statement (decision 2026-11-28, recorded in docs/SOURCES.md). Rows keep their order: book "AGE" / "JUB", chapter 1,
verse = row number, so each sentence has a stable reference. Duplicate Ge'ez sentences are kept once.

    python -m sources.age_dataset
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from mezgebe import records  # noqa: E402
from mezgebe.normalize import normalize_text, search_key  # noqa: E402
from sources.base import Extractor  # noqa: E402

SOURCE_ID = "age_dataset"
RAW = ROOT / "raw" / "age"
MIN_RATIO, MAX_RATIO = 0.5, 2.2      # Amharic/Ge'ez length; the median is 1.13 and 94% fall inside
doubtful = [0]


def _s(v) -> str:
    """Cell text; empty cells come through as NaN numbers."""
    return v.strip() if isinstance(v, str) else ""


def rows_to_sentences(rows: list[dict], book: str, seen: set[str]) -> list[dict]:
    out = []
    for n, r in enumerate(rows, 1):
        r = {k: _s(v) for k, v in r.items()}
        gez = normalize_text((r.get("gez") or "").strip())
        if not gez or search_key(gez) in seen:
            continue
        seen.add(search_key(gez))
        am = normalize_text((r.get("amh") or "").strip()) or None
        en = (r.get("eng") or "").strip() or None
        # The Ge'ez (Greek-based numbering) and Amharic/English (Hebrew-based) are sometimes paired with the wrong
        # verse. A length ratio far from the usual ~1.1 means the pair cannot be the same verse: keep the Ge'ez only.
        if am and not MIN_RATIO <= len(am) / len(gez) <= MAX_RATIO:
            am = en = None
            doubtful[0] += 1
        out.append({"text_gez": gez, "text_am": am, "text_en": en, "book": book, "chapter": 1, "verse": n,
                    "kind": "sentence", "versification": "dataset order", "confidence": 0.9, "ref": f"{book} {n}"})
    return out


class AgeExtractor(Extractor):
    source_id = SOURCE_ID

    def extract(self) -> records.SourceFile:
        seen: set[str] = set()
        s = rows_to_sentences(json.loads((RAW / "AGE.json").read_text(encoding="utf-8")), "AGE", seen)
        s += rows_to_sentences(json.loads((RAW / "Kufale.json").read_text(encoding="utf-8")), "JUB", seen)
        print(f"sentences={len(s)} with_amharic={sum(1 for x in s if x['text_am'])} translation_dropped={doubtful[0]}")
        return records.SourceFile(SOURCE_ID, None, [], s)


def main() -> int:
    for st in (sys.stdout, sys.stderr):
        st.reconfigure(encoding="utf-8")
    print("wrote", AgeExtractor().run())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
