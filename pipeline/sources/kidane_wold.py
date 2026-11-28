"""Source A: Kidane Wold Kifle, መጽሐፈ ሰዋስው ወግስ ወመዝገበ ቃላት ሐዲስ (1948 E.C.): Ge'ez → Amharic.

Digitized glosses from the Ge'ez Frontier Foundation data archive (https://github.com/geezorg/data,
geez/kidane-wolde-kifle/kidane-wolde-kifle-glosses.xlsx), licensed CC BY-SA 4.0 by GFF.

Spreadsheet columns, as printed in the dictionary:
  A  headword, sometimes followed by derived endings or variant spellings (ዐዚር ሮት, ጐሞር ጎሞር)
  B  in brackets: for verbs the three church-grammar forms (ቀዳማይ ካልዓይ ሣልሳይ), e.g. (ዘለቀ ይዘልቅ ይዝልቅ);
     for nouns plural/feminine endings (ሣን ሳት) and etymology (ዕብ Hebrew, ጽርእ Greek, ሱር Syriac, ዐረ Arabic)
  C  the Amharic definition, then example phrases and Bible references
Nothing is invented: the record copies these columns; the short meaning is the definition's first clause.

    python -m sources.kidane_wold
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

SOURCE_ID = "kidane_wold"
XLSX = ROOT / "raw" / "geezorg" / "kidane-wolde-kifle-glosses.xlsx"
ETH_WORD = re.compile(r"^[ሀ-ፚ]+$")
ETYM = ("ዕብ", "ጽርእ", "ሱር", "ዐረ", "ዐረብ", "ሮማ", "ቅብ", "ፋርስ", "ላቲ")
SAME_AS_ABOVE = "ዝኒ ከማሁ"


def clean(s) -> str:
    return normalize_text(re.sub(r"\s+", " ", str(s or "")).replace("፡፡", "።")).strip()


def verb_forms(b: str) -> dict | None:
    """'(ዘለቀ ይዘልቅ ይዝልቅ)' or '(ንኅለ አው ነኅለ ይንኅል ይንኅል፡፡ ዕብ …)' → perfect / imperfect / jussive.
    The imperfect is the first word starting with a person prefix (ይ የ ያ), the jussive the word after it,
    the perfect the word before it."""
    inner = b.strip().strip("()").split("።")[0]
    toks = [t for t in re.split(r"[\s፡]+", inner) if ETH_WORD.match(t)]
    for i, tok in enumerate(toks):
        if i >= 1 and i + 1 < len(toks) and tok[0] in "ይየያ" and toks[i + 1][0] in "ይየያ":
            return {"perfect": toks[i - 1], "imperfect": tok, "jussive": toks[i + 1]}
    return None


def short_meaning(c: str) -> str | None:
    """The definition proper: first clause before the examples, without the 'በቁሙ' ('literally') label."""
    first = re.split(r"[።፤]", c, maxsplit=1)[0].strip()
    while True:                                   # labels can stack: "ዝኒ ከማሁ በቁሙ …"
        stripped = re.sub(r"^(በቁሙ|ዝኒ ከማሁ)\s*", "", first).strip()
        if stripped == first:
            break
        first = stripped
    first = re.sub(r"\([^)]*\)", "", first).strip()
    return first or None


def parse_rows(rows) -> list[dict]:
    entries: list[dict] = []
    for n, row in enumerate(rows, 1):
        a, b, c = (row + (None, None, None))[:3]
        a_txt, b_txt, c_txt = clean(a), clean(b), clean(c)
        toks = a_txt.split()
        if not toks or not ETH_WORD.match(toks[0]) or not c_txt:
            continue
        head = toks[0]
        # extra tokens: full variant spellings (same first letter, ≥ 2 letters) or derived endings (kept as note)
        variants = [t for t in toks[1:] if ETH_WORD.match(t) and len(t) >= len(head) - 1 and t[0] in head[:2]]
        endings = [t for t in toks[1:] if t not in variants]
        vf = verb_forms(b_txt) if b_txt else None
        etym = b_txt if b_txt and any(e in b_txt for e in ETYM) else None
        forms = []
        if vf:
            forms = [{"form_gez": vf["imperfect"], "tense": "imperfect", "person": "3", "number": "sg", "gender": "m"},
                     {"form_gez": vf["jussive"], "tense": "jussive", "person": "3", "number": "sg", "gender": "m"}]
        entries.append({
            "headword_gez": head,
            "pos": "verb" if vf else None,
            "meaning_am": short_meaning(c_txt),
            "senses": [{"definition_am": c_txt, "register": None}],
            "forms": forms,
            "verb_forms": vf,                 # Kidane Wold Kifle's own ቀዳማይ/ካልዓይ/ሣልሳይ, for linking and engine checks
            # verbs are entered under the verbal noun; attach the meaning to the dictionary's perfect-tense entry
            "attach_headwords": ([vf["perfect"]] if vf else []) + [head] + variants,
            "variants": variants or None,
            "endings_note": " ".join(endings) or None,
            "grammar_note": b_txt or None,
            "etymology": etym,
            "same_as_above": c_txt.startswith(SAME_AS_ABOVE),
            "confidence": 0.95,
            "ref": f"row {n}",
        })
    return entries


class KidaneWoldExtractor(Extractor):
    source_id = SOURCE_ID

    def extract(self) -> records.SourceFile:
        import openpyxl
        ws = openpyxl.load_workbook(XLSX, read_only=True).worksheets[0]
        entries = parse_rows(list(ws.iter_rows(values_only=True)))
        verbs = sum(1 for e in entries if e["verb_forms"])
        print(f"entries={len(entries)} verbs_with_forms={verbs}")
        return records.SourceFile(SOURCE_ID, None, entries, [])


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding="utf-8")
    print("wrote", KidaneWoldExtractor().run())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
