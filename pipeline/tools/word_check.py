"""Check candidate lesson words against the built dictionary before using them in a lesson.

    python tools/word_check.py ቤት ማይ ቆመ ...        # or one word per line on stdin

Prints, per word: found or not, part of speech, Kidane Wold Kifle's attested ካልዓይ / ሣልሳይ (if any), and the start
of the Amharic meaning. A lesson may only use words this prints as found.
"""
from __future__ import annotations

import sqlite3
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE))
from mezgebe.normalize import search_key  # noqa: E402


def main(words: list[str]) -> None:
    conn = sqlite3.connect(HERE / "out" / "mezgebe.db")
    for w in words:
        rows = conn.execute("""SELECT l.id, l.headword_gez, l.pos, l.meaning_am,
                 (SELECT form_gez FROM forms f WHERE f.lemma_id=l.id AND f.source_id='kidane_wold' AND f.tense='imperfect'),
                 (SELECT form_gez FROM forms f WHERE f.lemma_id=l.id AND f.source_id='kidane_wold' AND f.tense='jussive')
                 FROM lemmas l WHERE l.search_gez=? ORDER BY (l.headword_gez != ?), (l.meaning_am IS NULL), l.frequency DESC""",
                            (search_key(w), w)).fetchall()
        if not rows:
            print(f"✗ {w}")
            continue
        _, hw, pos, am, imp, jus = rows[0]
        forms = f" [{imp} / {jus}]" if imp else ""
        exact = "" if hw == w else f" (as {hw})"
        print(f"✓ {w}{exact} {pos or '?'}{forms}: {(am or '—')[:60]}")


if __name__ == "__main__":
    args = sys.argv[1:] or [line.strip() for line in sys.stdin if line.strip()]
    main(args)
