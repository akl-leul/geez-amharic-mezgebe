"""English Wiktionary's Ge'ez entries, as machine-readable data from kaikki.org (Wiktextract), CC BY-SA 4.0.

Download (cached in raw/kaikki/): https://kaikki.org/dictionary/Ge%27ez/kaikki.org-dictionary-Geez.jsonl
Each line is one entry: word, part of speech, senses with English glosses. The record copies the glosses; words the
dictionary already has get the English meaning in their own field (meaning_en, credited to Wiktionary).

    python -m sources.wiktionary
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from mezgebe import records  # noqa: E402
from mezgebe.normalize import normalize_text  # noqa: E402
from sources.base import Extractor  # noqa: E402

SOURCE_ID = "wiktionary"
JSONL = ROOT / "raw" / "kaikki" / "kaikki-geez.jsonl"
POS = {"noun": "noun", "name": "noun", "verb": "verb", "adj": "adj", "adv": "adv", "prep": "prep", "conj": "conj",
       "pron": "pron", "num": "num"}
WORD = re.compile(r"^[ሀ-፿]+(?: [ሀ-፿]+)*$")


def parse(lines: list[str]) -> list[dict]:
    entries = []
    for n, line in enumerate(lines, 1):
        r = json.loads(line)
        word = normalize_text(r.get("word", "")).strip()
        glosses = [g.strip() for s in r.get("senses", []) for g in s.get("glosses", []) if g.strip()]
        if not WORD.match(word) or not glosses:
            continue
        entries.append({
            "headword_gez": word,
            "pos": POS.get(r.get("pos")),
            "pos_detail": {"name": "proper", "intj": "interjection"}.get(r.get("pos")),
            "meaning_en": "; ".join(dict.fromkeys(glosses)),
            "attach_headwords": [word],
            "confidence": 0.9,
            "ref": f"{word} ({r.get('pos')})",
        })
    return entries


class WiktionaryExtractor(Extractor):
    source_id = SOURCE_ID

    def extract(self) -> records.SourceFile:
        entries = parse(JSONL.read_text(encoding="utf-8").splitlines())
        print(f"entries={len(entries)}")
        return records.SourceFile(SOURCE_ID, None, entries, [])


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding="utf-8")
    print("wrote", WiktionaryExtractor().run())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
