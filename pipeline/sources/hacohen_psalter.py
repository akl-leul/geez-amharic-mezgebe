"""Source C (Ge'ez side): the Ethiopic Psalter, Ludolf's 1701 edition as digitized by Ran HaCohen.

Pages: https://www.tau.ac.il/~hacohen/Psalm/PsalmNrR <n>.html  (n = 1..151, Rahlfs/LXX verse numbering, 2024)
Licence (stated by the editor): free for NONCOMMERCIAL use, copying and distribution, provided the copyright
notice "© Ran HaCohen" and the permission notice appear in all copies. Text: Ludolf, Psalterium Davidis
aethiopice et latine, Frankfurt 1701.

Output: one sentence record per verse, book "PSA", chapter = psalm number (Ethiopic/LXX numbering).
Superscriptions (titles) follow Rahlfs: verse 1 when Rahlfs counts the title, else verse 0.
Verse numbers are kept exactly as printed. Where the printed sequence breaks (source typos such as
"14, 14"), the verse is flagged (confidence 0.5 → review queue) with a suggested number when one is safe.

Usage:  python -m sources.hacohen_psalter            # ~151 requests at the site's 10 s crawl delay (~25 min)
"""
from __future__ import annotations

import html
import re
import sys
from pathlib import Path
from urllib.parse import quote

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from mezgebe import records  # noqa: E402
from mezgebe.fetch import Fetcher  # noqa: E402
from mezgebe.normalize import normalize_text  # noqa: E402
from sources.base import Extractor  # noqa: E402

SOURCE_ID = "hacohen_psalter"
BASE = "https://www.tau.ac.il/~hacohen/"
PAGE = "Psalm/PsalmNrR {n}.html"
N_PSALMS = 151
NOTICE = ("© Ran HaCohen. Permission to use, copy, and distribute for any NONCOMMERCIAL purpose is granted "
          "without fee, provided that the copyright notice and this permission notice appear in all copies.")

_P_RE = re.compile(r"<p\b[^>]*>(.*?)</p>", re.S | re.I)
_CAP_RE = re.compile(r"<!--Cap\.-->\s*(\d+)\s*<!--Cap\.end\s*-->", re.I)
_VERSE_RE = re.compile(r"^\s*(?:</a>)?\s*<span\b[^>]*>\s*(\d+)\s*</span>", re.I)
_SPAN_NUM_RE = re.compile(r"<span\b[^>]*>\s*(\d+)\s*</span>", re.I)
_TAG_RE = re.compile(r"<[^>]+>")


def _clean(fragment: str) -> str:
    t = html.unescape(_TAG_RE.sub(" ", fragment)).replace("\xa0", " ")
    return re.sub(r"\s+", " ", t).strip()


def _has_ethiopic(text: str) -> bool:
    return any("ሀ" <= c <= "፿" for c in text)


def parse_psalm(page: str, expected: int | None = None) -> tuple[int, list[tuple[int, str]]]:
    """Return (psalm number, [(verse number as printed, text), ...]) in page order.
    The title line gets the number printed with it, or 0 when it has none.
    Duplicate numbers are NOT merged; check_numbering() deals with them."""
    chapter = None
    items: list[list] = []  # [num, [lines]]

    def add(text_html: str) -> None:
        text = _clean(text_html)
        if text and _has_ethiopic(text) and items:
            items[-1][1].append(text)

    for raw in _P_RE.findall(page):
        if chapter is None:
            m = _CAP_RE.search(raw)
            if not m:
                continue  # page header / numbering switch, before the psalm starts
            chapter = int(m.group(1))
            raw = re.sub(r"^\s*</a>", "", raw[m.end():])
            if not _VERSE_RE.match(raw):
                items.append([0, []])  # unnumbered title
        # a verse number can start a line or sit in the middle of one ("… ለትምህርት ። 2 ዘአመ …")
        parts = _SPAN_NUM_RE.split(raw)
        add(parts[0])
        for k in range(1, len(parts), 2):
            items.append([int(parts[k]), []])
            add(parts[k + 1])
    if chapter is None:
        raise ValueError("no psalm number found on page")
    if expected is not None and chapter != expected:
        raise ValueError(f"page says Psalm {chapter}, expected {expected}")
    return chapter, [(n, normalize_text(" ".join(lines))) for n, lines in items if lines]


def number_superscription(items: list[tuple[int, str]]) -> tuple[list[tuple[int, str]], int | None]:
    """Rahlfs counts a psalm's title as verse 1 when the Greek has one (the text then starts at 2).
    Unnumbered title + verse 1 next → title stays verse 0 (Ethiopic-only title, e.g. Ps 1).
    Unnumbered title + anything else next → title is verse 1.
    Returns (items, superscription verse number or None)."""
    if not items:
        return items, None
    first_num, first_text = items[0]
    if first_num == 0:
        if len(items) > 1 and items[1][0] == 1:
            return items, 0
        return [(1, first_text)] + items[1:], 1
    return items, None


def check_numbering(items: list[tuple[int, str]]) -> list[dict]:
    """Flag verses whose printed number is not previous + 1. Suggest sequential numbers only when that
    renumbering meets the printed numbers again later in the psalm (a local typo); otherwise flag the
    first break without a suggestion. The printed number itself is never changed here."""
    out = [{"verse": n, "text": t, "suspect": False, "suggested_verse": None} for n, t in items]
    i = 1
    while i < len(out):
        prev = out[i - 1]["suggested_verse"] or out[i - 1]["verse"]
        if out[i]["verse"] == prev + 1:
            i += 1
            continue
        j = i
        while j < len(out) and out[j]["verse"] != prev + 1 + (j - i):
            j += 1
        if j < len(out):  # renumbering from i re-joins the printed numbers at j
            for k in range(i, j):
                out[k]["suspect"] = True
                out[k]["suggested_verse"] = prev + 1 + (k - i)
            i = j
        elif all(out[k]["verse"] == out[i]["verse"] for k in range(i, len(out))) and out[i]["verse"] == prev:
            # psalm ends on a repeated number (Ps 46 "9, 9", Ps 71 "19, 19"): nothing follows to re-join,
            # but a trailing duplicate is unambiguous
            for k in range(i, len(out)):
                out[k]["suspect"] = True
                out[k]["suggested_verse"] = prev + 1 + (k - i)
            i = len(out)
        else:             # never re-joins: a real gap or a different scheme; flag only this verse
            out[i]["suspect"] = True
            i += 1
    return out


LUDOLF_PAGE = "Psalm/Psalm {n}.html"   # same text, Ludolf's 1701 verse numbering (used by Dillmann's citations)


def align_numberings(primary: list[tuple[int, str]], other: list[tuple[int, str]]) -> dict[int, list[int]]:
    """Map each verse of `primary` to the verse number(s) of `other` covering the same words.
    Both are the same text with different verse divisions, so tokens are aligned with difflib and every
    primary verse collects the `other` verse numbers its tokens fall in. Unmatched tokens are ignored."""
    import difflib
    from mezgebe.normalize import search_key, tokenize

    def flat(items):
        toks, owner = [], []
        for v, t in items:
            for tok in tokenize(t):
                toks.append(search_key(tok))
                owner.append(v)
        return toks, owner

    pt, pv = flat(primary)
    ot, ov = flat(other)
    out: dict[int, list[int]] = {}
    sm = difflib.SequenceMatcher(None, pt, ot, autojunk=False)
    for a, b, size in sm.get_matching_blocks():
        for k in range(size):
            lst = out.setdefault(pv[a + k], [])
            if ov[b + k] not in lst:
                lst.append(ov[b + k])
    return out


class PsalterExtractor(Extractor):
    source_id = SOURCE_ID

    def __init__(self, fetcher: Fetcher | None = None, psalms: range = range(1, N_PSALMS + 1)):
        super().__init__(fetcher)
        self.psalms = psalms

    def extract(self) -> records.SourceFile:
        sentences, failed, flagged = [], [], []
        for n in self.psalms:
            url = BASE + quote(PAGE.format(n=n))
            try:
                ch, items = parse_psalm(self.fetcher.get_text(url), expected=n)
                items, sup = number_superscription(items)
                checked = check_numbering(items)
            except Exception as e:
                failed.append(f"Ps {n}: {e}")
                print(f"  Ps {n}: FAILED {e}", flush=True)
                continue
            # Ludolf numbering of the same text, for resolving Dillmann's citations
            ludolf_map: dict[int, list[int]] = {}
            try:
                lurl = BASE + quote(LUDOLF_PAGE.format(n=n))
                _, litems = parse_psalm(self.fetcher.get_text(lurl), expected=n)
                # positional key so duplicate printed numbers stay distinct during alignment
                ludolf_map = align_numberings([(i, t) for i, (_, t) in enumerate(items)], litems)
            except Exception as e:
                print(f"  Ps {n}: no Ludolf numbering ({type(e).__name__}: {e})", flush=True)
            seen: dict[int, int] = {}
            for idx, c in enumerate(checked):
                v = c["verse"]
                seen[v] = seen.get(v, 0) + 1
                ref = f"PSA {ch}:{v}" + ("" if seen[v] == 1 else f"#{seen[v]}")  # duplicate printed number
                rec = {
                    "text_gez": c["text"], "text_am": None, "text_en": None,
                    "book": "PSA", "chapter": ch, "verse": v,
                    "versification": "LXX-Rahlfs",
                    "kind": "superscription" if idx == 0 and sup is not None else "verse",
                    "confidence": 0.5 if c["suspect"] else 1.0, "ref": ref, "url": url,
                    "alt_refs": [{"scheme": "Ludolf", "book": "PSA", "chapter": ch, "verse": lv}
                                 for lv in ludolf_map.get(idx, [])],
                }
                if c["suspect"]:
                    rec["issues"] = ["printed verse number breaks the sequence"]
                    rec["suggested_verse"] = c["suggested_verse"]
                    flagged.append(f"Ps {ch}: printed {v} -> suggested {c['suggested_verse']}")
                sentences.append(rec)
            n_s = sum(1 for c in checked if c["suspect"])
            print(f"  Ps {n}: {len(checked)} verses" + (f" ({n_s} flagged)" if n_s else ""), flush=True)
        print(f"sentences={len(sentences)} flagged={len(flagged)} failed={len(failed)}")
        for f in flagged:
            print("  FLAG", f)
        for f in failed:
            print("  FAILED", f, file=sys.stderr)
        return records.SourceFile(SOURCE_ID, None, [], sentences)


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding="utf-8")
    print("wrote", PsalterExtractor().run())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
