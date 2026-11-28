"""Search over lemma_fts. The app (Phase 3) will mirror this logic in TypeScript."""
from __future__ import annotations

import sqlite3

from . import fidel
from .normalize import search_key
from .translit import search_key_latin


def _fts_query(key: str) -> str:
    toks = [t.replace('"', "") for t in key.split() if t]
    return " ".join(f'"{t}"*' for t in toks)


def is_ethiopic_query(q: str) -> bool:
    return any(fidel.is_ethiopic(c) for c in q)


def search(conn: sqlite3.Connection, q: str, direction: str = "gez", limit: int = 20) -> list[sqlite3.Row]:
    """direction='gez': query is a Ge'ez word (or Latin translit). direction='am': query is an Amharic meaning."""
    if not q.strip():
        return []
    if is_ethiopic_query(q):
        col = "gez" if direction == "gez" else "am"
        match = f"{col} : ({_fts_query(search_key(q))})"
    else:
        lat = _fts_query(search_key_latin(q))
        en = _fts_query(q.lower())
        match = f"(lat : ({lat})) OR (en : ({en}))"
    if match.endswith("()") or "()" in match:
        return []
    conn.row_factory = sqlite3.Row
    return conn.execute(
        """SELECT l.id, l.headword_gez, l.translit, l.pos, l.meaning_am, l.meaning_en,
                  (SELECT s.definition_la FROM senses s WHERE s.lemma_id = l.id AND s.definition_la IS NOT NULL
                   ORDER BY s."order" LIMIT 1) AS gloss_la,
                  bm25(lemma_fts, 10.0, 3.0, 2.0, 5.0) AS score
           FROM lemma_fts JOIN lemmas l ON l.id = lemma_fts.rowid
           WHERE lemma_fts MATCH ?
           ORDER BY (l.search_gez = ?) DESC, score, l.frequency DESC
           LIMIT ?""",
        (match, search_key(q) if is_ethiopic_query(q) else "", limit),
    ).fetchall()
