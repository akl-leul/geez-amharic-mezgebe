"""Hiyaw-Lisan (ሕያው ልሳን) Ge'ez word list, 2007-09-05, from the Ge'ez Frontier Foundation data archive
(https://github.com/geezorg/data, geez/Hiyaw-Lisan-20070905.txt), licensed CC BY-SA 4.0 by GFF.

One word per line: the Ge'ez word, a tab, and an Amharic grammar label. There are no meanings. Words already in the
dictionary get this source added (and their part of speech, when the dictionary has none and the spelling is exact);
the rest become new headwords. Only labels whose meaning is certain are mapped; every label is kept as printed in
`pos_detail`:
    ስ.  ስም (noun)      ቅ.  ቅጽል (adjective)      any label with ግ (ግ. ርግ. ኢግ. ተግ. ሥግ. …)  ግስ (verb)
Slashes give spelling variants (ህሉና/ህልውና). Lines that are notes rather than words are skipped.

    python -m sources.hiyaw_lisan
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from mezgebe import records  # noqa: E402
from mezgebe.normalize import normalize_text  # noqa: E402
from sources.base import Extractor  # noqa: E402

SOURCE_ID = "hiyaw_lisan"
TXT = ROOT / "raw" / "geezorg" / "Hiyaw-Lisan-20070905.txt"
WORD = re.compile(r"^[ሀ-ፚ]+(?: [ሀ-ፚ]+)*$")


def map_pos(label: str) -> str | None:
    lab = label.replace(" ", "")
    if lab in ("ስ.", "ስ"):
        return "noun"
    if lab in ("ቅ.", "ቅ"):
        return "adj"
    if re.fullmatch(r"[ኢርተሥ/]*ግ\.?", lab):
        return "verb"
    return None


def parse_lines(lines: list[str]) -> list[dict]:
    entries, seen = [], set()
    for n, line in enumerate(lines, 1):
        parts = line.rstrip("\n").split("\t")
        raw = normalize_text(parts[0].replace("﻿", "")).strip()
        label = re.sub(r"\s+", " ", parts[1]).strip() if len(parts) > 1 else ""
        forms = [f.strip() for f in raw.split("/") if f.strip()]
        if not forms or not all(WORD.match(f) for f in forms):
            continue                                  # notes like "/አፍቅረ-ኒ/ = አፍቀረኒ"
        head, variants = forms[0], forms[1:]
        key = (head, label)
        if key in seen:
            continue
        seen.add(key)
        entries.append({
            "headword_gez": head,
            "pos": map_pos(label),
            "pos_detail": label or None,
            "attach_headwords": [head] + variants,
            "attach_fill_pos": True,
            "wordlist": True,
            "variants": variants,
            "confidence": 0.95,
            "ref": f"line {n}",
        })
    return entries


class HiyawLisanExtractor(Extractor):
    source_id = SOURCE_ID

    def extract(self) -> records.SourceFile:
        entries = parse_lines(TXT.read_text(encoding="utf-8").splitlines())
        mapped = sum(1 for e in entries if e["pos"])
        print(f"entries={len(entries)} with_mapped_pos={mapped}")
        return records.SourceFile(SOURCE_ID, None, entries, [])


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding="utf-8")
    print("wrote", HiyawLisanExtractor().run())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
