"""Ge'ez sentences OCR'd from the church books on myorthodoxbooks.org (owner decision 2026-11-28; no licence stated).

Input: raw/myob/ocr_church/NN.json from `python -m ocr.church`. Only columns that read as Ge'ez are used (Amharic-only
letters ሸ ቸ ኘ ኸ ዠ ጀ ጨ under 0.4% of the text); their lines are joined and cut into sentences at "።". A sentence is
kept when it is clean Ethiopic, has 4–60 words, contains no Amharic-only letter, and at least 45% of its words are
known (dictionary headword, dictionary form or a word of an existing sentence) — this drops OCR junk from manuscript
photos, chant notation and tables. No translations: the books' Amharic paragraphs do not line up with the Ge'ez.
Everything is unproofread OCR and the app says so.

    python -m sources.myob_church
"""
from __future__ import annotations

import json
import re
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from mezgebe import records  # noqa: E402
from mezgebe.normalize import normalize_text, search_key  # noqa: E402
from ocr.myob import AM_ONLY, clean_line  # noqa: E402
from sources.base import Extractor  # noqa: E402

SOURCE_ID = "myob"          # same source and licence as the NT verses; book codes tell them apart
SRC = ROOT / "raw" / "myob" / "ocr_church"
MANIFEST = ROOT / "raw" / "myob" / "manifest.json"
DB = ROOT / "out" / "mezgebe.db"
MIN_KNOWN = 0.45


def known_words() -> set[str]:
    c = sqlite3.connect(DB)
    k = {x for (x,) in c.execute("SELECT search_gez FROM lemmas")} | {x for (x,) in c.execute("SELECT search_gez FROM forms")}
    for (t,) in c.execute("SELECT search_gez FROM sentences"):
        k.update(t.split())
    return k


def sentences_from_column(lines: list) -> list[str]:
    text = " ".join(clean_line(t) for _, t in lines)
    text = re.sub(r"\s+", " ", text)
    # word dividers in the scans OCR as a jumble of ፡ ፤ ፣ ፥: a run of them is one word break
    return [re.sub(r"(?:\s*[፡፤፣፥]\s*)+|\s+", " ", x).strip() + " ።" for x in re.split(r"።|፡፡", text) if x.strip()]


def keep(s: str, known: set[str]) -> bool:
    words = [w for w in re.split(r"[\s፡።፣፤፥፦]+", s) if w]
    if not 4 <= len(words) <= 60 or any(c in AM_ONLY for c in s):
        return False
    if re.search(r"[፩-፼]{3,}", s):                                # numeral debris
        return False
    hits = sum(1 for w in words if search_key(w) in known)
    return hits / len(words) >= MIN_KNOWN


class MyobChurchExtractor(Extractor):
    source_id = "myob_church"

    def extract(self) -> records.SourceFile:
        titles = {m["i"]: m["title"] for m in json.loads(MANIFEST.read_text(encoding="utf-8"))}
        known = known_words()
        out, seen, per = [], set(), {}
        for f in sorted(SRC.glob("*.json")):
            data = json.loads(f.read_text(encoding="utf-8"))
            book = f"CB{data['index']:02d}"
            n = 0
            for page in data["pages"]:
                k = 0
                for col in page.get("columns", []):
                    if col["am_share"] >= 0.004:
                        continue
                    for s in sentences_from_column(col["lines"]):
                        # paragraph numerals and stray separators at the start ("፳ ወሶበ…", "፡ አንትሙሰ…")
                        s = normalize_text(re.sub(r"^(?:[፩-፼]+[^\s]*\s+|[፡፣፤:]\s*)+", "", s))
                        if not keep(s, known) or search_key(s) in seen:
                            continue
                        seen.add(search_key(s))
                        k += 1
                        n += 1
                        out.append({"text_gez": s, "book": book, "chapter": page["page"] + 1, "verse": k, "kind": "ocr",
                                    "versification": "page order (OCR)", "confidence": 0.9,
                                    "ref": f"{book} p{page['page'] + 1}:{k}"})
            per[titles.get(data["index"], book)] = n
        for t, n in per.items():
            print(f"  {n:6d}  {t}")
        print(f"sentences={len(out)}")
        return records.SourceFile(SOURCE_ID, None, [], out)


def main() -> int:
    for st in (sys.stdout, sys.stderr):
        st.reconfigure(encoding="utf-8")
    print("wrote", MyobChurchExtractor().run())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
