"""Source C2: more books of the Ethiopic Bible as digitized by Ran HaCohen (https://www.tau.ac.il/~hacohen/).

Licence (site-wide, "General Information", checked 2026-11-28): "For the digitized Ethiopic texts, permission to use,
copy, and distribute for any NONCOMMERCIAL purpose is granted without fee, provided that the copyright notice
Ran HaCohen and this permission notice appear in all copies." Same terms as the Psalter (hacohen_psalter).

Books taken: those whose chapters the site lists one page per chapter in its menus (Biblia.html, NTBiblia.html):
Kings I–IV (= 1–2 Samuel, 1–2 Kings; Dillmann's edition) and the NT letters 1–2 Thessalonians, 1–2 Timothy,
1–2 Peter, 1–3 John (Platt's edition). Pages that are scans only (e.g. Isaiah) or paged editions (Jubilees) are left
out. A chapter is one paragraph with the verse numbers inline ("1 ሀለወ … ። 2 ወቦ …"); verses are cut at the
numbers 1, 2, 3 … in order, so a stray number inside the text cannot start a verse out of sequence.

    python -m sources.hacohen_bible        # ~130 pages at the site's 10 s crawl delay (~25 min); pages are cached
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

SOURCE_ID = "hacohen_bible"
BASE = "https://www.tau.ac.il/~hacohen/"
INDEXES = ("Biblia.html", "NTBiblia.html")
# page-name prefix → (book code, versification note)
BOOKS = {
    "Regum/RegI": "1SA", "Regum/RegII": "2SA", "Regum/RegIII": "1KI", "Regum/RegIV": "2KI",
    "NT/PThesI": "1TH", "NT/PThesII": "2TH", "NT/PTimI": "1TI", "NT/PTimII": "2TI",
    "NT/EpPetI": "1PE", "NT/EpPetII": "2PE", "NT/EpIohI": "1JN", "NT/EpIohII": "2JN", "NT/EpIohIII": "3JN",
}
OPTION = re.compile(r'new Option\("[^"]*",\s*"([^"]+\.html)"\)')
TAG = re.compile(r"<[^>]+>")


def chapter_pages(index_pages: list[str]) -> list[tuple[str, str, int]]:
    """(url path, book code, chapter) for every chapter page of the books above, in menu order."""
    out, seen = [], set()
    for page in index_pages:
        for path in OPTION.findall(page):
            m = re.fullmatch(r"(.+?)\s*(\d+)?\.html", path)
            if not m or m.group(1) not in BOOKS or path in seen:
                continue
            seen.add(path)
            out.append((path, BOOKS[m.group(1)], int(m.group(2) or 1)))
    return out


def page_text(page: str) -> str:
    body = page.split("<body", 1)[-1]
    body = re.sub(r"<script\b.*?</script>", " ", body, flags=re.S | re.I)
    return re.sub(r"\s+", " ", html.unescape(TAG.sub(" ", body)).replace("\xa0", " ")).strip()


def split_verses(text: str) -> list[tuple[int, str]]:
    """Cut at verse numbers 1, 2, 3 … in sequence (each must stand alone before Ge'ez text). Verse 1 starts at the
    last "1" before verse 2, so a chapter number or header in front of it is not taken as part of the verse."""
    pat = lambda n: re.compile(rf"(?:^|\s){n}\s+(?=[\[\(ሀ-፿])")
    ones = list(pat(1).finditer(text))
    if not ones:
        return []
    two = pat(2).search(text, ones[0].end())
    first = [m for m in ones if not two or m.start() < two.start()][-1]
    cuts, n, pos = [(1, first.start(), first.end())], 2, first.end()
    while (m := pat(n).search(text, pos)):
        cuts.append((n, m.start(), m.end()))
        pos, n = m.end(), n + 1
    verses = []
    for i, (num, _, end) in enumerate(cuts):
        stop = cuts[i + 1][1] if i + 1 < len(cuts) else len(text)
        v = normalize_text(text[end:stop]).strip()
        v = re.split(r"[^ሀ-፿\s\[\]()።፡፣፤፥፦፧፨]", v)[0].strip()   # page navigation after the text
        if any("ሀ" <= c <= "፿" for c in v):
            verses.append((num, v))
    return verses


class HaCohenBibleExtractor(Extractor):
    source_id = SOURCE_ID

    def __init__(self, fetcher: Fetcher | None = None):
        super().__init__(fetcher)

    def extract(self) -> records.SourceFile:
        pages = chapter_pages([self.fetcher.get_text(BASE + i) for i in INDEXES])
        print(f"{len(pages)} chapter pages")
        sentences = []
        for path, book, ch in pages:
            url = BASE + quote(path)
            verses = split_verses(page_text(self.fetcher.get_text(url)))
            for v, text in verses:
                sentences.append({"text_gez": text, "book": book, "chapter": ch, "verse": v,
                                  "versification": "Ethiopic (HaCohen)", "kind": "verse",
                                  "confidence": 0.95, "ref": f"{book} {ch}:{v}", "url": url})
            print(f"  {book} {ch}: {len(verses)} verses", flush=True)
        return records.SourceFile(SOURCE_ID, None, [], sentences)


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding="utf-8")
    print("wrote", HaCohenBibleExtractor().run())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
