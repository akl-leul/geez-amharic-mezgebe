"""Ge'ez–Amharic New Testament verses OCR'd from myorthodoxbooks.org (the Ethiopian Orthodox Church's bilingual
edition; owner decision 2026-11-28 to use this site, which states no licence).

Input: raw/myob/ocr/NN.json written by `python -m ocr.myob` (manifest indices 19–45 = Matthew … Revelation).
Each page's Ge'ez and Amharic verses are paired by position (ocr.myob.pair_page). Kept:
  * Ge'ez text that is Ethiopic script, at least 3 words, without Amharic-only letters (ሸ ቸ ኘ ኸ ዠ ጀ ጨ);
  * its Amharic only when the lengths fit (Amharic/Ge'ez 0.5–2.2), else the Ge'ez stays alone.
References are book + page (chapter = page number, verse = order on the page), because OCR'd chapter and verse
numerals are unreliable. Everything is unproofread OCR and the app says so.

    python -m sources.myob
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from mezgebe import records  # noqa: E402
from mezgebe.normalize import normalize_text, search_key  # noqa: E402
from ocr.myob import AM_ONLY, pair_page  # noqa: E402
from sources.base import Extractor  # noqa: E402

SOURCE_ID = "myob"
OCR = ROOT / "raw" / "myob" / "ocr"
BOOKS = ["MAT", "MRK", "LUK", "JHN", "ACT", "ROM", "1CO", "2CO", "GAL", "EPH", "PHP", "COL", "1TH", "2TH", "1TI", "2TI",
         "TIT", "PHM", "HEB", "1PE", "2PE", "1JN", "2JN", "3JN", "JAS", "JUD", "REV"]          # manifest 19 … 45


def good_geez(t: str) -> bool:
    words = [w for w in re.split(r"[\s፡።፣፤፥፦]+", t) if w]
    eth = [c for c in t if "ሀ" <= c <= "፿"]
    return len(words) >= 3 and len(eth) >= 0.9 * len(t.replace(" ", "")) and not any(c in AM_ONLY for c in t)


def clean_am(t: str) -> str | None:
    """Amharic column: drop leftover cross-reference numerals and their book abbreviations (e.g. "ሉቃ ፻፪", "ምዕ ፲")."""
    t = re.sub(r"(?:(?:ምዕ|ሉቃ|ማቴ|ማር|ዮሐ|ራእ|ሐዋ|ዘዳ|ኢሳ|መዝ)\S*\s*)?(?:[፩-፼]+[\s፡፣፤።,\-–]*)+", " ", t)
    t = normalize_text(re.sub(r"\s+", " ", t)).strip(" ፡፣፤")
    return t if len(t.split()) >= 3 else None


class MyobExtractor(Extractor):
    source_id = SOURCE_ID

    def extract(self) -> records.SourceFile:
        out, seen, dropped_am = [], set(), 0
        for f in sorted(OCR.glob("*.json")):
            data = json.loads(f.read_text(encoding="utf-8"))
            book = BOOKS[data["index"] - 19]
            for page in data["pages"]:
                for k, v in enumerate(pair_page(page), 1):
                    gez = normalize_text(v["gez"])
                    if not good_geez(gez) or search_key(gez) in seen:
                        continue
                    seen.add(search_key(gez))
                    am = clean_am(v["am"]) if v.get("am") else None
                    if am and not 0.5 <= len(am) / len(gez) <= 2.2:
                        am, dropped_am = None, dropped_am + 1
                    out.append({"text_gez": gez, "text_am": am, "book": book, "chapter": page["page"] + 1, "verse": k,
                                "kind": "ocr", "versification": "page order (OCR)", "confidence": 0.9,
                                "ref": f"{book} p{page['page'] + 1}:{k}"})
        print(f"sentences={len(out)} with_amharic={sum(1 for s in out if s['text_am'])} amharic_dropped={dropped_am}")
        return records.SourceFile(SOURCE_ID, None, [], out)


def main() -> int:
    for st in (sys.stdout, sys.stderr):
        st.reconfigure(encoding="utf-8")
    print("wrote", MyobExtractor().run())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
