"""Build pipeline/out/mezgebe.db from pipeline/out/<source>.json.

    python pipeline/build_db.py                 # shippable DB: approved, licensed sources only
    python pipeline/build_db.py --dev           # local review DB incl. unverified sources -> mezgebe.dev.db (never ship)

Gates (in order):
  1. License: a source ships only if sources.json says approved=true and its license is on the allow-list.
  2. Human review: pipeline/review/corrections.csv can approve / fix / reject individual records.
  3. Confidence: records below --threshold (default 0.85) that are not human-approved go to
     out/review_queue.csv and are left out of the DB.
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import sqlite3
import sys
import time
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from mezgebe import records  # noqa: E402
from mezgebe.normalize import normalize_text, search_key, tokenize  # noqa: E402
from mezgebe.search import search  # noqa: E402
from mezgebe.translit import search_key_latin, transliterate  # noqa: E402

OUT = HERE / "out"
SCHEMA = HERE / "schema.sql"
# The DB is a collection of separately licensed works, not one combined work (owner decision 2026-11-28).
LICENSE_NOTICE = ("This database is a collection. Each field is under the licence of the source it names: an entry's "
                  "headword, part of speech, root and grammar under lemmas.license; meaning_am / meaning_en under the licence "
                  "of meaning_am_source / meaning_en_source; senses, forms, sentences and translations under their source_id. "
                  "Licences and credits are in the sources table. Generated forms (origin = 'engine') are Mezgebe's own work.")
REGISTRY = HERE / "sources.json"
CORRECTIONS = HERE / "review" / "corrections.csv"
CHECK_WORDS = HERE / "check_words.txt"
DB_VERSION = "1.0.0"          # content release; bump on every shipped rebuild
SCHEMA_VERSION = 4            # v1 locked 2026-11-28; 002 the course; 003 a source per meaning field; 004 course units

for stream in (sys.stdout, sys.stderr):
    try:
        stream.reconfigure(encoding="utf-8")
    except AttributeError:
        pass


def load_registry() -> tuple[dict[str, dict], set[str]]:
    reg = json.loads(REGISTRY.read_text(encoding="utf-8"))
    return {s["id"]: s for s in reg["sources"]}, set(reg["allowed_licenses"])


def load_corrections() -> dict[tuple[str, str], list[dict]]:
    """(source_id, ref) -> [{action: approve|fix|reject, field, value}, ...] in file order.
    Several rows per item are allowed (e.g. fix the text AND the verse targets)."""
    if not CORRECTIONS.exists():
        return {}
    out: dict[tuple[str, str], list[dict]] = {}
    with CORRECTIONS.open(encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            out.setdefault((r["source_id"], r["ref"]), []).append(r)
    return out


def parse_targets(value: str, scheme: str = "LXX-Rahlfs") -> list[dict]:
    """'PSA 22:1; PSA 22:2' -> target dicts (a reviewer moving a translation to the right verse)."""
    out = []
    for part in re.split(r"[;,]\s*", value or ""):
        m = re.match(r"^\s*([A-Z0-9]+)\s+(\d+):(\d+)\s*$", part)
        if m:
            out.append({"scheme": scheme, "book": m[1], "chapter": int(m[2]), "verse": int(m[3])})
    return out


_INT_FIELDS = {"verse", "chapter"}


def apply_correction(rec: dict, corr: list[dict] | dict | None) -> tuple[dict | None, bool]:
    """Apply a human's decisions to one record. Returns (record or None if rejected, human_approved)."""
    if not corr:
        return rec, False
    rows = corr if isinstance(corr, list) else [corr]
    approved = False
    for c in rows:
        action = (c.get("action") or "").strip()
        if action == "reject":
            return None, True
        if action == "fix" and c.get("field"):
            field, value = c["field"], c.get("value")
            if field in _INT_FIELDS:
                value = int(value)
            elif field == "targets":
                value = parse_targets(value)
            rec = {**rec, field: value}
        approved = approved or action in ("approve", "fix")
    return rec, approved


def nfc(s: str | None) -> str | None:
    return unicodedata.normalize("NFC", s).strip() if s else s


def build(dev: bool, threshold: float, out_path: Path) -> int:
    registry, allowed = load_registry()
    corrections = load_corrections()
    files = sorted(p for p in OUT.glob("*.json"))

    if out_path.exists():
        out_path.unlink()
    conn = sqlite3.connect(out_path)
    conn.executescript(SCHEMA.read_text(encoding="utf-8"))

    review_rows: list[dict] = []
    pending_translations: list = []
    per_source: dict[str, Counter] = defaultdict(Counter)
    lemma_ids: dict[tuple, int] = {}
    root_ids: dict[str, int] = {}
    lemma_srcs: dict[int, set[str]] = defaultdict(set)
    ref_to_lemma: dict[tuple[str, str], int] = {}   # (source_id, ref) -> lemma id
    by_search: dict[str, list[tuple[int, str | None, str]]] = {}   # search key -> [(lemma id, pos, headword)] so far
    # attached meanings, written once all are known: lemma id -> [(sort key, source id, text)]
    attached_am: dict[int, list[tuple[tuple, str, str]]] = defaultdict(list)

    def root_id(rec: dict, source_id: str) -> int | None:
        """Roots are keyed by the source's id for the root heading (falls back to the root text)."""
        text = nfc(rec.get("root"))
        if not text and not rec.get("root_ref"):
            return None
        key = f"{source_id}:{rec['root_ref']}" if rec.get("root_ref") else f"text:{text}"
        if key not in root_ids:
            cur = conn.execute("INSERT INTO roots(root_key, headword_gez) VALUES (?,?)", (key, text))
            root_ids[key] = cur.lastrowid
        return root_ids[key]

    for path in files:
        sf = records.load(path)
        src = registry.get(sf.source_id)
        if src is None:
            raise SystemExit(f"{path.name}: source_id {sf.source_id!r} is not in sources.json")
        shippable = src.get("approved") and src.get("license") in allowed
        c = per_source[sf.source_id]
        if not shippable and not dev:
            c["held_license"] += len(sf.entries) + len(sf.sentences)
            continue
        conn.execute("INSERT OR IGNORE INTO sources VALUES (?,?,?,?,?,?)",
                     (src["id"], src["name"], src.get("url"), src["license"], sf.fetched_at, src.get("attribution")))

        for rec in sf.entries:
            ref = str(rec.get("ref", ""))
            rec, human_ok = apply_correction(rec, corrections.get((sf.source_id, ref)))
            if rec is None:
                c["rejected"] += 1
                continue
            conf = float(rec.get("confidence", 1.0))
            if conf < threshold and not human_ok:
                c["review"] += 1
                review_rows.append({"source_id": sf.source_id, "ref": ref, "kind": "entry",
                                    "confidence": f"{conf:.2f}", "headword_gez": rec.get("headword_gez"),
                                    "root": rec.get("root"), "pos": rec.get("pos"),
                                    "meaning_am": rec.get("meaning_am"), "meaning_en": rec.get("meaning_en"),
                                    "license": src["license"]})
                continue
            hw = normalize_text(nfc(rec["headword_gez"]))
            # Merge key. Root and homograph number keep distinct words with the same spelling apart, and two
            # records from the SAME source are never merged (a source's own entries are distinct by definition).
            key = (hw, rec.get("pos"), nfc(rec.get("root")), rec.get("homograph"))
            rid = root_id(rec, sf.source_id)
            # A source whose entries name the dictionary words they explain ("attach_headwords", e.g. Kidane Wold
            # Kifle's verbal noun ቀድሶ → the verb ቀደሰ) adds its meanings to that existing entry instead of making
            # a duplicate. Preference: the exact spelling (ስን "tooth" is not ሥን "beauty", though both fold to one
            # search key), then the same part of speech, then entries without a POS label.
            attach = None
            exact = False
            for cand in rec.get("attach_headwords") or []:
                cand_hw = normalize_text(nfc(cand))
                lids = by_search.get(search_key(cand_hw), [])
                if lids:
                    rank = lambda x: (0 if x[2] == cand_hw else 1,
                                      0 if rec.get("pos") and x[1] == rec.get("pos") else 1 if x[1] is None else 2)
                    best = sorted(lids, key=rank)[0]
                    attach, exact = best[0], best[2] == cand_hw
                    break
            if attach is not None:
                lid = attach
                am = nfc(rec.get("meaning_am"))
                if am:
                    # A source with several entries of one spelling (Kidane's ርግብ: "fortieth" and "dove") keeps all
                    # of them, exact spellings and full definitions first; short cross-reference lists come last.
                    attached_am[lid].append(((0 if exact else 1, 0 if len(am.split()) >= 4 else 1, len(attached_am[lid])),
                                             sf.source_id, am))
                conn.execute("UPDATE lemmas SET confidence = MIN(confidence, ?) WHERE id = ?", (1.0 if human_ok else conf, lid))
                en = rec.get("meaning_en")
                if en:   # English meaning in its own field, credited to this source (only where none yet)
                    conn.execute("""UPDATE lemmas SET meaning_en = ?, meaning_en_source = ?
                                    WHERE id = ? AND meaning_en IS NULL""", (en, sf.source_id, lid))
                if exact and rec.get("pos"):
                    # only on an exact spelling: fill a missing part of speech (Hiyaw-Lisan labels 5,881 words)
                    cur = conn.execute("UPDATE lemmas SET pos = ? WHERE id = ? AND pos IS NULL", (rec["pos"], lid))
                    c["pos_filled"] += cur.rowcount
                c["attached"] += 1
                c["attached_folded"] += 0 if exact else 1
            elif key not in lemma_ids or sf.source_id in lemma_srcs[lemma_ids[key]]:
                cur = conn.execute(
                    """INSERT INTO lemmas(root_id, headword_gez, translit, pos, verb_type, gender, number,
                         meaning_am, meaning_en, kid_meaning_am, license, search_gez, confidence,
                         pos_detail, homograph, xref_gez, meaning_am_source, meaning_en_source)
                       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                    (rid, hw, transliterate(hw), rec.get("pos"), rec.get("verb_type"),
                     rec.get("gender"), rec.get("number"), nfc(rec.get("meaning_am")), rec.get("meaning_en"),
                     nfc(rec.get("kid_meaning_am")), src["license"], search_key(hw), 1.0 if human_ok else conf,
                     rec.get("pos_detail"), rec.get("homograph"), nfc(rec.get("xref_gez")),
                     sf.source_id if rec.get("meaning_am") else None, sf.source_id if rec.get("meaning_en") else None))
                lemma_ids.setdefault(key, cur.lastrowid)
                lid = cur.lastrowid
                by_search.setdefault(search_key(hw), []).append((lid, rec.get("pos"), hw))
                c["lemmas_new"] += 1
            else:
                lid = lemma_ids[key]
                am, en = nfc(rec.get("meaning_am")), rec.get("meaning_en")
                conn.execute("""UPDATE lemmas SET
                                  meaning_am_source = CASE WHEN meaning_am IS NULL AND ? IS NOT NULL THEN ? ELSE meaning_am_source END,
                                  meaning_en_source = CASE WHEN meaning_en IS NULL AND ? IS NOT NULL THEN ? ELSE meaning_en_source END,
                                  meaning_am = COALESCE(meaning_am, ?), meaning_en = COALESCE(meaning_en, ?),
                                  root_id = COALESCE(root_id, ?), gender = COALESCE(gender, ?),
                                  confidence = MIN(confidence, ?)
                                WHERE id = ?""",
                             (am, sf.source_id, en, sf.source_id, am, en, rid, rec.get("gender"),
                              1.0 if human_ok else conf, lid))
                c["lemmas_merged"] += 1
            ref_to_lemma[(sf.source_id, ref)] = lid
            lemma_srcs[lid].add(sf.source_id)
            conn.execute("INSERT OR IGNORE INTO lemma_sources VALUES (?,?,?)", (lid, sf.source_id, ref))
            start = conn.execute("SELECT COUNT(*) FROM senses WHERE lemma_id=?", (lid,)).fetchone()[0]
            for i, s in enumerate(rec.get("senses", [])):
                conn.execute("""INSERT INTO senses(lemma_id, "order", definition_am, definition_en, register, source_id,
                                  sense_n, definition_la, note_la, citations_json, phrases_gez_json)
                                VALUES (?,?,?,?,?,?,?,?,?,?,?)""",
                             (lid, start + i + 1, nfc(s.get("definition_am")), s.get("definition_en"),
                              s.get("register"), sf.source_id, s.get("n"), s.get("definition_la"), s.get("note_la"),
                              json.dumps(s["citations"], ensure_ascii=False) if s.get("citations") else None,
                              json.dumps([nfc(p) for p in s["phrases_gez"]], ensure_ascii=False)
                              if s.get("phrases_gez") else None))
            for fm in rec.get("forms", []):
                fg = normalize_text(nfc(fm["form_gez"]))
                conn.execute("""INSERT INTO forms(lemma_id, form_gez, translit, tense, person, number, gender,
                                  suffix, description_am, search_gez, origin, source_id) VALUES (?,?,?,?,?,?,?,?,?,?, 'source', ?)""",
                             (lid, fg, transliterate(fg), fm.get("tense"), fm.get("person"), fm.get("number"),
                              fm.get("gender"), fm.get("suffix"), nfc(fm.get("description_am")), search_key(fg), sf.source_id))

        if sf.translations:
            pending_translations.append((sf, src, c))
        for rec in sf.sentences:
            ref = str(rec.get("ref", ""))
            rec, human_ok = apply_correction(rec, corrections.get((sf.source_id, ref)))
            if rec is None:
                c["rejected"] += 1
                continue
            conf = float(rec.get("confidence", 1.0))
            if conf < threshold and not human_ok:
                c["review"] += 1
                note = "; ".join(rec.get("issues") or [])
                if rec.get("suggested_verse") is not None:
                    note += f"; suggested verse {rec['suggested_verse']} (approve: action=fix, field=verse)"
                review_rows.append({"source_id": sf.source_id, "ref": ref, "kind": "sentence",
                                    "confidence": f"{conf:.2f}", "headword_gez": rec.get("text_gez"),
                                    "meaning_am": rec.get("text_am"), "meaning_en": rec.get("text_en"),
                                    "license": src["license"], "note": note or None})
                continue
            if isinstance(rec.get("verse"), str):          # a human fix from corrections.csv
                rec = {**rec, "verse": int(rec["verse"])}
            gez = normalize_text(nfc(rec["text_gez"]))
            cur = conn.execute("""INSERT INTO sentences(text_gez, text_am, text_en, book, chapter, verse, source_id,
                              license, level, search_gez, versification, kind) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
                         (gez, nfc(rec.get("text_am")), rec.get("text_en"), rec.get("book"), rec.get("chapter"),
                          rec.get("verse"), sf.source_id, src["license"], rec.get("level"), search_key(gez),
                          rec.get("versification"), rec.get("kind")))
            sid = cur.lastrowid
            refs = []
            if rec.get("book") and rec.get("chapter") is not None and rec.get("verse") is not None:
                refs.append((rec.get("versification") or "source", rec["book"], rec["chapter"], rec["verse"]))
            refs += [(a["scheme"], a["book"], a["chapter"], a["verse"]) for a in rec.get("alt_refs") or []]
            conn.executemany("INSERT OR IGNORE INTO sentence_refs VALUES (?,?,?,?,?)",
                             [(sid, *r) for r in refs])
            c["sentences"] += 1

    # translations: resolved only now, after every source's verses (and their refs) are in the DB
    for sf, src, c in pending_translations:
        for t in sf.translations:
            ref = str(t.get("ref", ""))
            t, human_ok = apply_correction(t, corrections.get((sf.source_id, ref)))
            if t is None:
                c["rejected"] += 1
                continue
            conf = float(t.get("confidence", 1.0))
            if conf < threshold and not human_ok:
                c["review"] += 1
                review_rows.append({"source_id": sf.source_id, "ref": ref, "kind": "translation",
                                    "confidence": f"{conf:.2f}", "meaning_am": t.get("text"),
                                    "license": src["license"], "note": "; ".join(t.get("issues") or []) or None})
                continue
            sids = []
            for tg in t.get("targets") or []:
                sids += [r[0] for r in conn.execute(
                    "SELECT sentence_id FROM sentence_refs WHERE scheme=? AND book=? AND chapter=? AND verse=?",
                    (tg["scheme"], tg["book"], tg["chapter"], tg["verse"]))]
            if not sids:
                c["translation_unresolved"] += 1
                continue
            own = t.get("own_ref") or {}   # may be null (e.g. OCR'd text whose own numbering is unreadable)
            text = normalize_text(nfc(t["text"]))
            cur = conn.execute("""INSERT INTO translations(lang, text, source_id, license, ref, scheme, book, chapter,
                                    verse, confidence, search_key, reviewed) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
                               (t["lang"], text, sf.source_id, src["license"], ref, own.get("scheme"), own.get("book"),
                                own.get("chapter"), own.get("verse"), 1.0 if human_ok else conf, search_key(text),
                                int(human_ok)))
            conn.executemany("INSERT OR IGNORE INTO translation_targets VALUES (?,?)",
                             [(cur.lastrowid, sid) for sid in dict.fromkeys(sids)])
            c["translations"] += 1
    # one translation <-> exactly one verse: also store it on the verse itself
    conn.execute("""UPDATE sentences SET text_am = (
                      SELECT t.text FROM translation_targets tt JOIN translations t ON t.id = tt.translation_id
                      WHERE tt.sentence_id = sentences.id AND t.lang = 'am')
                    WHERE text_am IS NULL AND id IN (
                      SELECT tt.sentence_id FROM translation_targets tt JOIN translations t ON t.id = tt.translation_id
                      WHERE t.lang = 'am' GROUP BY tt.sentence_id HAVING COUNT(*) = 1)
                      AND id IN (SELECT tt.sentence_id FROM translation_targets tt
                                 WHERE (SELECT COUNT(*) FROM translation_targets x
                                        WHERE x.translation_id = tt.translation_id) = 1)""")

    # attached meanings: one field per source, so only the first source to attach fills meaning_am of a lemma
    # that has none of its own
    for lid, items in attached_am.items():
        items.sort(key=lambda x: x[0])
        src = items[0][1]
        text = " ፤ ".join(dict.fromkeys(t for _, s_, t in items if s_ == src))
        conn.execute("""UPDATE lemmas SET meaning_am = ?, meaning_am_source = ?
                        WHERE id = ? AND (meaning_am IS NULL OR meaning_am_source = ?)""", (text, src, lid, src))
    gloss_stats = apply_glosses(conn, registry)
    # root headings -> their lemma
    for key, rid in root_ids.items():
        if not key.startswith("text:"):
            sid, ref = key.split(":", 1)
            if (sid, ref) in ref_to_lemma:
                conn.execute("UPDATE roots SET lemma_id=? WHERE id=?", (ref_to_lemma[(sid, ref)], rid))
    # provenance + FTS
    for lid, srcs in lemma_srcs.items():
        conn.execute("UPDATE lemmas SET source_ids=? WHERE id=?", (json.dumps(sorted(srcs)), lid))
    link_tokens(conn)
    cite_stats = link_citations(conn)
    lesson_stats = load_lessons(conn)
    fill_fts(conn, sentences=dev)
    if not dev:
        slim(conn)
        # The app reads neither the sentence index nor the per-word token table (examples are already linked, and
        # the app analyses text itself); leaving them empty keeps the shipped DB about 38 MB smaller.
        conn.execute("DELETE FROM sentence_tokens")
    conn.executemany("INSERT INTO db_meta VALUES (?,?)", [
        ("version", DB_VERSION), ("schema_version", str(SCHEMA_VERSION)), ("built_at", time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())),
        ("dev_build", "1" if dev else "0"), ("confidence_threshold", str(threshold)),
        ("license_notice", LICENSE_NOTICE),
    ])
    conn.commit()
    conn.execute("VACUUM")

    write_review_queue(review_rows)
    report(conn, per_source, len(review_rows), out_path)
    if cite_stats:
        print("\nCitation links:", dict(cite_stats))
    print("\nTeaching glosses:", gloss_stats)
    print(f"\nCourse: {lesson_stats['lessons']} lessons in {lesson_stats['units']} of {lesson_stats['planned']} units, "
          f"{lesson_stats['approved']} approved by a teacher")
    for m in lesson_stats["unknown_words"]:
        print("  not found:", m)
    conn.close()
    return 0


def link_tokens(conn: sqlite3.Connection) -> None:
    """Tokenize every sentence; link tokens to lemmas/forms by exact folded match only.
    Prefix stripping (ወ-, በ-, ...) is Phase 2's morphological analyzer, so unlinked tokens stay NULL."""
    by_head = dict(conn.execute("SELECT search_gez, MIN(id) FROM lemmas GROUP BY search_gez"))
    by_form = {k: (lid, fid) for k, lid, fid in
               conn.execute("SELECT search_gez, lemma_id, MIN(id) FROM forms GROUP BY search_gez")}
    for sid, text in conn.execute("SELECT id, text_gez FROM sentences").fetchall():
        for pos, tok in enumerate(tokenize(text)):
            k = search_key(tok)
            lid, fid = by_head.get(k), None
            if lid is None and k in by_form:
                lid, fid = by_form[k]
            conn.execute("INSERT INTO sentence_tokens(sentence_id, position, token_gez, lemma_id, form_id) VALUES (?,?,?,?,?)",
                         (sid, pos, tok, lid, fid))
            if lid:
                conn.execute("INSERT OR IGNORE INTO examples(lemma_id, sentence_id, basis) VALUES (?,?, 'token-match')",
                             (lid, sid))
    conn.execute("""UPDATE lemmas SET frequency = (SELECT COUNT(*) FROM sentence_tokens t WHERE t.lemma_id = lemmas.id)""")


# Dictionary citation abbreviations -> (sentence book code, numbering scheme the dictionary uses).
# Resolved through sentence_refs, so a citation finds the verse under the dictionary's own numbering.
CITATION_BOOKS = {"Ps.": ("PSA", "Ludolf")}   # Dillmann cites the Psalter in Ludolf's (1701) numbering
_CITE_RE = re.compile(r"^(?P<book>[A-Za-z]+\.)\s*(?P<ch>\d+)\s*,\s*(?P<v>\d+)")


def link_citations(conn: sqlite3.Connection) -> Counter:
    """Turn dictionary citations like 'Ps. 22,1' into examples rows. 'verified' = 1 when one of the Ge'ez
    phrases the dictionary quotes in that sense occurs in the cited verse (homophone-folded substring)."""
    verses: dict[tuple, list[tuple[int, str]]] = defaultdict(list)
    for scheme, b, c, v, sid, key in conn.execute("""SELECT r.scheme, r.book, r.chapter, r.verse, s.id, s.search_gez
                                                  FROM sentence_refs r JOIN sentences s ON s.id = r.sentence_id"""):
        verses[(scheme, b, c, v)].append((sid, key))
    st = Counter()
    if not verses:
        return st
    rows = conn.execute("""SELECT id, lemma_id, citations_json, phrases_gez_json FROM senses
                           WHERE citations_json IS NOT NULL""").fetchall()
    for sense_id, lid, cj, pj in rows:
        phrases = [search_key(p) for p in json.loads(pj)] if pj else []
        for cite in json.loads(cj):
            m = _CITE_RE.match(cite)
            if not m or m["book"] not in CITATION_BOOKS:
                continue
            book, scheme = CITATION_BOOKS[m["book"]]
            st["cited"] += 1
            hits = verses.get((scheme, book, int(m["ch"]), int(m["v"])))
            if not hits:
                st["verse_missing"] += 1
                continue
            for sid, vkey in hits:      # a cited verse may span two verses of the stored numbering
                ok = any(p and p in vkey for p in phrases)
                st["verified" if ok else "unverified"] += 1
                conn.execute("""INSERT INTO examples(lemma_id, sentence_id, basis, verified, sense_id)
                                VALUES (?,?, 'citation', ?, ?)
                                ON CONFLICT(lemma_id, sentence_id) DO UPDATE SET
                                  basis='citation', verified=MAX(verified, excluded.verified),
                                  sense_id=COALESCE(sense_id, excluded.sense_id)""",
                             (lid, sid, int(ok), sense_id))
    return st


GLOSSES = HERE / "curated" / "glosses.tsv"


def apply_glosses(conn: sqlite3.Connection, registry: dict) -> dict:
    """Short teaching meanings (curated/glosses.tsv: headword_gez, pos, gloss_am, gloss_en, basis, status) go into
    kid_meaning_am (and meaning_en where the entry has none), each field naming the glosses as its source."""
    src = registry.get("mezgebe_glosses")
    if not GLOSSES.exists() or not src or not src.get("approved"):
        return {}
    conn.execute("INSERT OR IGNORE INTO sources VALUES (?,?,?,?,?,?)",
                 (src["id"], src["name"], src.get("url"), src["license"], None, src.get("attribution")))
    stats = Counter()
    with GLOSSES.open(encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f, delimiter="	"):
            hw = normalize_text(nfc(row["headword_gez"].strip()))
            if not hw or hw.startswith("#"):
                continue
            pos = (row.get("pos") or "").strip() or None
            lid = conn.execute("""SELECT id FROM lemmas WHERE headword_gez = ? AND (? IS NULL OR pos = ? OR pos IS NULL)
                                  ORDER BY (? IS NOT NULL AND pos IS NOT ?), frequency DESC, (meaning_am IS NULL) LIMIT 1""",
                               (hw, pos, pos, pos, pos)).fetchone()
            if not lid:   # spelled with a homophone letter in the dictionary (ብፁዕ / ብጹዕ)
                lid = conn.execute("""SELECT id FROM lemmas WHERE search_gez = ?
                                      ORDER BY (meaning_am IS NULL), frequency DESC LIMIT 1""", (search_key(hw),)).fetchone()
            if not lid:
                stats["unmatched"] += 1
                print("  gloss without a dictionary entry:", hw)
                continue
            am, en = (row.get("gloss_am") or "").strip() or None, (row.get("gloss_en") or "").strip() or None
            conn.execute("""UPDATE lemmas SET kid_meaning_am = COALESCE(?, kid_meaning_am),
                              kid_meaning_source = CASE WHEN ? IS NOT NULL THEN ? ELSE kid_meaning_source END,
                              meaning_en_source = CASE WHEN meaning_en IS NULL AND ? IS NOT NULL THEN ? ELSE meaning_en_source END,
                              meaning_en = COALESCE(meaning_en, ?) WHERE id = ?""",
                         (am, am, src["id"], en, src["id"], en, lid[0]))
            conn.execute("INSERT OR IGNORE INTO lemma_sources VALUES (?,?,?)", (lid[0], src["id"], hw))
            stats["applied"] += 1
            stats["approved"] += (row.get("status") or "").strip() == "approved"
    return dict(stats)


def load_lessons(conn: sqlite3.Connection) -> dict:
    """The course (pipeline/lessons). Every [[word]] and {{conj:…}} must name a word the dictionary has, so
    lessons never carry hand-written Ge'ez glosses; unknown references are reported, not shipped silently."""
    from mezgebe.lessons import load_all, load_units
    parts, units = load_units()
    conn.executemany("INSERT INTO course_parts VALUES (?,?,?)", [(p["part"], p["title_am"], p["title_en"]) for p in parts])
    conn.executemany("INSERT INTO course_units VALUES (?,?,?,?)",
                     [(u["unit"], u["part"], u["title_am"], u["title_en"]) for u in units])
    lessons = load_all()
    unit_ids = {u["unit"] for u in units}
    stray = sorted({l.unit for l in lessons} - unit_ids)
    if stray:
        raise SystemExit(f"lessons name units missing from units.json: {stray}")
    known = {k for (k,) in conn.execute("SELECT search_gez FROM lemmas")}
    missing: list[str] = []
    for ls in lessons:
        for w in sorted(ls.word_refs() | ls.verb_refs() | ls.attested_refs()):
            if search_key(w) not in known:
                missing.append(f"{ls.path}: {w}")
        for w in sorted(ls.attested_refs()):
            if not conn.execute("""SELECT 1 FROM forms f JOIN lemmas l ON l.id = f.lemma_id
                                   WHERE l.search_gez = ? AND f.source_id = 'kidane_wold' LIMIT 1""", (search_key(w),)).fetchone():
                missing.append(f"{ls.path}: {w} (no attested forms)")
        for b, ch, v in sorted(ls.verse_refs()):
            if not conn.execute("SELECT 1 FROM sentences WHERE book=? AND chapter=? AND verse=?", (b, ch, v)).fetchone():
                missing.append(f"{ls.path}: verse {b} {ch}:{v}")
        for ex in ls.exercises:
            for n in ex.get("psalms", []):
                if not conn.execute("SELECT 1 FROM sentences WHERE book='PSA' AND chapter=?", (n,)).fetchone():
                    missing.append(f"{ls.path}: psalm {n}")
        for level in ("simple", "detailed"):
            conn.execute("""INSERT INTO grammar_lessons("order", title_am, title_en, body_md_am, body_md_en, level,
                              unit, slug, status, exercises_json) VALUES (?,?,?,?,?,?,?,?,?,?)""",
                         (ls.order, ls.title_am, ls.title_en, ls.blocks[level], ls.blocks.get(f"{level}-en"), level,
                          ls.unit, ls.slug, ls.status, json.dumps(ls.exercises, ensure_ascii=False)))
    return {"lessons": len(lessons), "units": len({l.unit for l in lessons}), "planned": len(units),
            "approved": sum(1 for l in lessons if l.status == "approved"), "unknown_words": missing}


MAX_EXAMPLES = 20      # the word page shows 8; 20 leaves room to grow without shipping 250k links


def slim(conn: sqlite3.Connection) -> None:
    """Release build only: keep each word's best MAX_EXAMPLES examples (same order as the app: verified, cited, with a
    translation, shortest), then drop OCR'd church-book and GeezSwitch sentences that no word uses as an example."""
    conn.execute(f"""DELETE FROM examples WHERE rowid IN (
        SELECT rowid FROM (SELECT e.rowid, ROW_NUMBER() OVER (PARTITION BY e.lemma_id
            ORDER BY e.verified DESC, (e.basis = 'citation') DESC, (s.text_am IS NULL), length(s.text_gez)) AS rn
          FROM examples e JOIN sentences s ON s.id = e.sentence_id) WHERE rn > {MAX_EXAMPLES})""")
    unused = "(book LIKE 'CB%' OR source_id = 'geezswitch') AND id NOT IN (SELECT sentence_id FROM examples)"
    conn.execute(f"DELETE FROM sentence_refs WHERE sentence_id IN (SELECT id FROM sentences WHERE {unused})")
    conn.execute(f"DELETE FROM sentence_tokens WHERE sentence_id IN (SELECT id FROM sentences WHERE {unused})")
    conn.execute(f"DELETE FROM sentences WHERE {unused}")


def fill_fts(conn: sqlite3.Connection, sentences: bool = True) -> None:
    rows = conn.execute("""
        SELECT l.id, l.search_gez, l.translit, COALESCE(l.meaning_am,''), COALESCE(l.meaning_en,''),
               COALESCE((SELECT group_concat(f.search_gez, ' ') FROM forms f WHERE f.lemma_id=l.id), ''),
               COALESCE((SELECT group_concat(COALESCE(s.definition_am,''), ' ') FROM senses s WHERE s.lemma_id=l.id), ''),
               COALESCE((SELECT group_concat(COALESCE(s.definition_en,''), ' ') FROM senses s WHERE s.lemma_id=l.id), '')
        FROM lemmas l""").fetchall()
    for lid, sg, tr, am, en, forms, sam, sen in rows:
        conn.execute("INSERT INTO lemma_fts(rowid, gez, am, en, lat) VALUES (?,?,?,?,?)",
                     (lid, f"{sg} {forms}".strip(), search_key(f"{am} {sam}"), f"{en} {sen}".lower(),
                      search_key_latin(tr or "")))
    for sid, gez, am, en in (conn.execute("SELECT id, search_gez, text_am, text_en FROM sentences").fetchall() if sentences else []):
        conn.execute("INSERT INTO sentence_fts(rowid, gez, am, en) VALUES (?,?,?,?)",
                     (sid, gez, search_key(am or ""), (en or "").lower()))


def write_review_queue(rows: list[dict]) -> None:
    path = OUT / "review_queue.csv"
    cols = ["source_id", "ref", "kind", "confidence", "headword_gez", "root", "pos", "meaning_am", "meaning_en",
            "license", "note"]
    with path.open("w", encoding="utf-8-sig", newline="") as f:  # BOM so Excel shows Ethiopic correctly
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)


def report(conn: sqlite3.Connection, per_source: dict, review_n: int, out_path: Path) -> None:
    print(f"\n== {out_path.name} ==")
    print("\nRows per table:")
    for t in ["sources", "roots", "lemmas", "lemma_sources", "forms", "senses", "sentences",
              "sentence_tokens", "examples", "grammar_lessons", "quiz_items"]:
        print(f"  {t:<16}{conn.execute(f'SELECT COUNT(*) FROM {t}').fetchone()[0]:>8}")
    print("\nPer source:")
    if not per_source:
        print("  (no source files in pipeline/out/ yet)")
    for sid, c in sorted(per_source.items()):
        print(f"  {sid:<24}" + ", ".join(f"{k}={v}" for k, v in sorted(c.items())))
    print(f"\nReview queue: {review_n} rows -> out/review_queue.csv")

    words = [w.strip() for w in CHECK_WORDS.read_text(encoding="utf-8").splitlines()
             if w.strip() and not w.startswith("#")] if CHECK_WORDS.exists() else []
    if words:
        print(f"\nCheck words ({len(words)}):")
        found = 0
        for w in words:
            hits = search(conn, w)
            found += bool(hits)
            top = "; ".join(f"{h['headword_gez']} ({h['pos'] or '?'}): {(h['meaning_am'] or h['meaning_en'] or ('la: ' + h['gloss_la'] if h['gloss_la'] else ''))[:40]}"
                            for h in hits[:2])
            print(f"  {'✓' if hits else '✗'} {w:<10} {top}")
        print(f"  -> {found}/{len(words)} found")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dev", action="store_true", help="include unverified sources (local review only)")
    ap.add_argument("--threshold", type=float, default=0.85, help="confidence below which records go to review")
    ap.add_argument("--out", type=Path, default=None)
    a = ap.parse_args()
    out = a.out or OUT / ("mezgebe.dev.db" if a.dev else "mezgebe.db")
    OUT.mkdir(exist_ok=True)
    return build(a.dev, a.threshold, out)


if __name__ == "__main__":
    raise SystemExit(main())
