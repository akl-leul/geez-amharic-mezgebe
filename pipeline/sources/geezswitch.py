"""GeezSwitch language-identification data (Gaim, Yang & Park, LREC 2022): the Ge'ez samples only.
https://github.com/fgaim/GeezSwitch-data — no licence file; the README says the text "was automatically collected
from sources on the internet" and the authors "do not claim any copyright on the content". The owner chose to use
it anyway (decision 2026-11-28, recorded in docs/SOURCES.md). There are no translations.

data/{train,dev,test}.tsv: id <TAB> language <TAB> text. Ge'ez rows → sentences, book "GSW", chapter 1,
verse = running number. Sentences already in the AGE dataset (same search key) are skipped.

    python -m sources.geezswitch          (run after sources.age_dataset)
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from mezgebe import records  # noqa: E402
from mezgebe.normalize import normalize_text, search_key  # noqa: E402
from sources.base import OUT, Extractor  # noqa: E402

SOURCE_ID = "geezswitch"
RAW = ROOT / "raw" / "geezswitch"


class GeezSwitchExtractor(Extractor):
    source_id = SOURCE_ID

    def extract(self) -> records.SourceFile:
        age = OUT / "age_dataset.json"
        seen = {search_key(s["text_gez"]) for s in json.loads(age.read_text(encoding="utf-8"))["sentences"]} if age.exists() else set()
        out, n, dup = [], 0, 0
        for part in ("train", "dev", "test"):
            for line in (RAW / f"{part}.tsv").read_text(encoding="utf-8").splitlines():
                cols = line.split("\t")
                if len(cols) < 3 or cols[1] != "geez":
                    continue
                gez = normalize_text(cols[2].strip())
                k = search_key(gez)
                if not gez or k in seen:
                    dup += 1
                    continue
                seen.add(k)
                n += 1
                out.append({"text_gez": gez, "book": "GSW", "chapter": 1, "verse": n, "kind": "sentence",
                            "versification": "dataset order", "confidence": 0.9, "ref": f"{part}:{cols[0]}"})
        print(f"sentences={len(out)} skipped_duplicates={dup}")
        return records.SourceFile(SOURCE_ID, None, [], out)


def main() -> int:
    for st in (sys.stdout, sys.stderr):
        st.reconfigure(encoding="utf-8")
    print("wrote", GeezSwitchExtractor().run())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
