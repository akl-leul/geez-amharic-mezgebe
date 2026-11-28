"""List every «…» Ge'ez phrase in the lessons that does NOT occur in the Psalter text.

    python tools/check_quotes.py

A phrase of two or more Ge'ez words inside «…» is looked up (word for word, punctuation ignored) in every Psalm
verse. Phrases that are not found are either grammar examples built for the lesson (fine, if the lesson does not
present them as a quotation) or mistakes. Review the list before a lesson is approved.
"""
from __future__ import annotations

import re
import sqlite3
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE))
from mezgebe.normalize import search_key  # noqa: E402

QUOTE = re.compile(r"«([^»]+)»")
GEEZ_WORD = re.compile(r"^[ሀ-፿]+$")


def main() -> None:
    conn = sqlite3.connect(HERE / "out" / "mezgebe.db")
    verses = [" " + search_key(t) + " " for (t,) in conn.execute("SELECT text_gez FROM sentences")]
    missing = 0
    for p in sorted((HERE / "lessons").glob("u*.md")):
        text = p.read_text(encoding="utf-8")
        for m in QUOTE.finditer(text):
            words = [w for w in re.split(r"[\s፡።፣፤፥፦]+", m.group(1).replace("*", "")) if w]
            if len(words) < 2 or not all(GEEZ_WORD.match(w) for w in words):
                continue
            key = " " + " ".join(search_key(w) for w in words) + " "
            if not any(key in v for v in verses):
                missing += 1
                print(f"{p.name}: «{m.group(1)}»")
    print(f"{missing} phrase(s) not found in the Psalter")


if __name__ == "__main__":
    main()
