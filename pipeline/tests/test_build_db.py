"""Integration test of build_db gates using a throwaway fixture.

Meanings are placeholders ("TEST-…"), not dictionary data, and the fixture lives in a temp dir only.
"""
import csv
import json
import sqlite3

import build_db
from mezgebe.search import search


def _setup(tmp_path, monkeypatch, approved=True, corrections=None):
    out = tmp_path / "out"
    out.mkdir()
    reg = {"allowed_licenses": ["public-domain"], "sources": [
        {"id": "fx", "name": "fixture", "url": None, "license": "public-domain", "approved": approved},
        {"id": "fx_unverified", "name": "fixture2", "url": None, "license": "unverified", "approved": False},
        {"id": "fx2", "name": "fixture3", "url": None, "license": "public-domain", "approved": approved},
    ]}
    (tmp_path / "sources.json").write_text(json.dumps(reg), encoding="utf-8")
    (out / "fx.json").write_text(json.dumps({"source_id": "fx", "fetched_at": None, "entries": [
        {"headword_gez": "ቃል", "pos": "noun", "meaning_en": "TEST-word", "confidence": 1.0, "ref": "1"},
        {"headword_gez": "ብርሐን", "pos": "noun", "meaning_am": "ሙከራ", "confidence": 0.95, "ref": "2"},
        {"headword_gez": "ቀደሰ", "root": "ቅድስ", "pos": "verb", "meaning_en": "TEST-verb", "confidence": 0.40, "ref": "3"},
        {"headword_gez": "ሀለ", "pos": "noun", "meaning_en": "TEST-hom1", "ref": "5"},
        {"headword_gez": "ሀለ", "pos": "noun", "meaning_en": "TEST-hom2", "ref": "6"},
    ], "sentences": [
        {"text_gez": "ቃል፡ ብርሐን።", "text_en": "TEST", "book": "TST", "chapter": 1, "verse": 1, "ref": "s1",
         "alt_refs": [{"scheme": "Other", "book": "TST", "chapter": 1, "verse": 7}]},
    ]}), encoding="utf-8")
    (out / "fx2.json").write_text(json.dumps({"source_id": "fx2", "entries": [
        {"headword_gez": "ቃል", "pos": "noun", "senses": [{"definition_en": "TEST-sense2"}], "ref": "4"}]}),
        encoding="utf-8")
    (out / "fx_unverified.json").write_text(json.dumps({"source_id": "fx_unverified", "entries": [
        {"headword_gez": "ሰላም", "pos": "noun", "meaning_en": "TEST-held", "ref": "1"}]}), encoding="utf-8")
    corr_path = tmp_path / "corrections.csv"
    if corrections:
        with corr_path.open("w", encoding="utf-8", newline="") as f:
            w = csv.DictWriter(f, fieldnames=["source_id", "ref", "action", "field", "value"])
            w.writeheader()
            w.writerows(corrections)
    monkeypatch.setattr(build_db, "OUT", out)
    monkeypatch.setattr(build_db, "REGISTRY", tmp_path / "sources.json")
    monkeypatch.setattr(build_db, "CORRECTIONS", corr_path)
    monkeypatch.setattr(build_db, "CHECK_WORDS", tmp_path / "none.txt")
    return out


def test_gates_merge_and_search(tmp_path, monkeypatch):
    out = _setup(tmp_path, monkeypatch)
    db = out / "t.db"
    build_db.build(dev=False, threshold=0.85, out_path=db)
    conn = sqlite3.connect(db)
    heads = {r[0] for r in conn.execute("SELECT headword_gez FROM lemmas")}
    assert heads == {"ቃል", "ብርሐን", "ሀለ"}                 # ቀደሰ held for review, ሰላም held by license
    # ቃል from fx and fx2 merged into one lemma with fx2's sense
    assert conn.execute("SELECT COUNT(*) FROM lemmas WHERE headword_gez='ቃል'").fetchone()[0] == 1
    assert conn.execute("SELECT COUNT(*) FROM senses").fetchone()[0] == 1
    # two entries from the same source are distinct words: never merged
    assert conn.execute("SELECT COUNT(*) FROM lemmas WHERE headword_gez='ሀለ'").fetchone()[0] == 2
    q = list(csv.DictReader((out / "review_queue.csv").open(encoding="utf-8-sig")))
    assert [r["ref"] for r in q] == ["3"]
    # homophone-tolerant search: typing ብርሃን finds stored ብርሐን; spelling kept
    assert [r["headword_gez"] for r in search(conn, "ብርሃን")] == ["ብርሐን"]
    assert [r["headword_gez"] for r in search(conn, "qal")] == ["ቃል"]
    assert search(conn, "ሙከራ", direction="am")[0]["headword_gez"] == "ብርሐን"
    # tokens linked and examples created
    assert conn.execute("SELECT COUNT(*) FROM examples").fetchone()[0] == 2


def test_unapproved_source_ships_nothing(tmp_path, monkeypatch):
    out = _setup(tmp_path, monkeypatch, approved=False)
    db = out / "t.db"
    build_db.build(dev=False, threshold=0.85, out_path=db)
    assert sqlite3.connect(db).execute("SELECT COUNT(*) FROM lemmas").fetchone()[0] == 0


def test_dev_build_includes_unverified(tmp_path, monkeypatch):
    out = _setup(tmp_path, monkeypatch)
    db = out / "t.db"
    build_db.build(dev=True, threshold=0.85, out_path=db)
    heads = {r[0] for r in sqlite3.connect(db).execute("SELECT headword_gez FROM lemmas")}
    assert "ሰላም" in heads


def test_corrections_approve_and_reject(tmp_path, monkeypatch):
    out = _setup(tmp_path, monkeypatch, corrections=[
        {"source_id": "fx", "ref": "3", "action": "approve", "field": "", "value": ""},
        {"source_id": "fx", "ref": "2", "action": "reject", "field": "", "value": ""},
    ])
    db = out / "t.db"
    build_db.build(dev=False, threshold=0.85, out_path=db)
    conn = sqlite3.connect(db)
    heads = {r[0] for r in conn.execute("SELECT headword_gez FROM lemmas")}
    assert heads == {"ቃል", "ቀደሰ", "ሀለ"}
    assert conn.execute("SELECT translit FROM lemmas WHERE headword_gez='ቀደሰ'").fetchone()[0] == "qädäsä"


def test_citations_link_and_verify(tmp_path, monkeypatch):
    out = _setup(tmp_path, monkeypatch)
    # extra source entry whose senses cite the fixture verse TST 1:1 (text "ቃል፡ ብርሐን።")
    (out / "fx2.json").write_text(json.dumps({"source_id": "fx2", "entries": [
        {"headword_gez": "ጠጠ", "pos": "noun", "ref": "c1", "senses": [
            {"definition_en": "TEST-c", "citations": ["Tst. 1,1"], "phrases_gez": ["ብርሃን"]},   # folds to match
            {"definition_en": "TEST-d", "citations": ["Tst. 1,1", "Tst. 9,9"], "phrases_gez": ["ሰሰ"]}]}]}),
        encoding="utf-8")
    monkeypatch.setattr(build_db, "CITATION_BOOKS", {"Tst.": ("TST", "source"), "Alt.": ("TST", "Other")})
    db = out / "t.db"
    build_db.build(dev=False, threshold=0.85, out_path=db)
    conn = sqlite3.connect(db)
    rows = conn.execute("""SELECT e.basis, e.verified FROM examples e JOIN lemmas l ON l.id=e.lemma_id
                           WHERE l.headword_gez='ጠጠ'""").fetchall()
    assert rows == [("citation", 1)]      # one verse; verified because sense 1's phrase occurs in it
    # the same verse found through another numbering scheme ("Alt. 1,7" = TST 1:1)
    n = conn.execute("SELECT COUNT(*) FROM sentence_refs WHERE scheme='Other' AND verse=7").fetchone()[0]
    assert n == 1


def test_translations_resolve_and_span(tmp_path, monkeypatch):
    out = _setup(tmp_path, monkeypatch)
    # fx has TST 1:1 (with alt ref Other 1:7); add a second verse, and an Amharic source with two translations
    fx = json.loads((out / "fx.json").read_text(encoding="utf-8"))
    fx["sentences"].append({"text_gez": "ሰሰ፡ ቀቀ።", "book": "TST", "chapter": 1, "verse": 2, "ref": "s2"})
    (out / "fx.json").write_text(json.dumps(fx), encoding="utf-8")
    (out / "fx2.json").write_text(json.dumps({"source_id": "fx2", "translations": [
        {"lang": "am", "text": "ሙከራ አንድ", "ref": "a1", "confidence": 0.9,
         "targets": [{"scheme": "Other", "book": "TST", "chapter": 1, "verse": 7}]},          # -> TST 1:1
        {"lang": "am", "text": "ሙከራ ሁለት", "ref": "a2", "confidence": 0.9,
         "targets": [{"scheme": "source", "book": "TST", "chapter": 1, "verse": 1},
                     {"scheme": "source", "book": "TST", "chapter": 1, "verse": 2}]},         # spans both
        {"lang": "am", "text": "ሙከራ ሦስት", "ref": "a3", "confidence": 0.4,
         "targets": [{"scheme": "source", "book": "TST", "chapter": 1, "verse": 2}]},         # -> review
    ]}), encoding="utf-8")
    db = out / "t.db"
    build_db.build(dev=False, threshold=0.85, out_path=db)
    conn = sqlite3.connect(db)
    assert conn.execute("SELECT COUNT(*) FROM translations").fetchone()[0] == 2
    assert conn.execute("SELECT COUNT(*) FROM translation_targets").fetchone()[0] == 3
    # TST 1:1 has two translations (a1 alone, a2 shared) -> not copied onto the verse; 1:2 only a shared one
    assert conn.execute("SELECT COUNT(*) FROM sentences WHERE text_am IS NOT NULL").fetchone()[0] == 0
    q = list(csv.DictReader((out / "review_queue.csv").open(encoding="utf-8-sig")))
    assert any(r["ref"] == "a3" and r["kind"] == "translation" for r in q)


def test_translation_one_to_one_fills_text_am(tmp_path, monkeypatch):
    out = _setup(tmp_path, monkeypatch)
    (out / "fx2.json").write_text(json.dumps({"source_id": "fx2", "translations": [
        {"lang": "am", "text": "ሙከራ", "ref": "a1",
         "targets": [{"scheme": "source", "book": "TST", "chapter": 1, "verse": 1}]}]}), encoding="utf-8")
    db = out / "t.db"
    build_db.build(dev=False, threshold=0.85, out_path=db)
    assert sqlite3.connect(db).execute("SELECT text_am FROM sentences").fetchone()[0] == "ሙከራ"


def test_several_corrections_on_one_translation(tmp_path, monkeypatch):
    out = _setup(tmp_path, monkeypatch, corrections=[
        {"source_id": "fx2", "ref": "a1", "action": "fix", "field": "text", "value": "የታረመ"},
        {"source_id": "fx2", "ref": "a1", "action": "fix", "field": "targets", "value": "TST 1:1"},
    ])
    (out / "fx2.json").write_text(json.dumps({"source_id": "fx2", "translations": [
        {"lang": "am", "text": "ስህተት", "ref": "a1", "confidence": 0.3,      # low: only a human fix lets it in
         "targets": [{"scheme": "LXX-Rahlfs", "book": "TST", "chapter": 9, "verse": 9}]}]}), encoding="utf-8")
    monkeypatch.setattr(build_db, "parse_targets", lambda v, scheme="source": [
        {"scheme": "source", "book": "TST", "chapter": 1, "verse": 1}])
    db = out / "t.db"
    build_db.build(dev=False, threshold=0.85, out_path=db)
    row = sqlite3.connect(db).execute("SELECT text, reviewed, confidence FROM translations").fetchone()
    assert row == ("የታረመ", 1, 1.0)


def test_parse_targets():
    assert build_db.parse_targets("PSA 22:1; PSA 22:2") == [
        {"scheme": "LXX-Rahlfs", "book": "PSA", "chapter": 22, "verse": 1},
        {"scheme": "LXX-Rahlfs", "book": "PSA", "chapter": 22, "verse": 2}]
    assert build_db.parse_targets("") == []


def test_attached_meaning_keeps_its_own_source(tmp_path, monkeypatch):
    """Owner decision 2026-11-28 ("Separate fields"): a meaning attached to another source's entry names its source,
    so each field stays under its own licence; the entry's own licence is not changed."""
    out = _setup(tmp_path, monkeypatch)
    (out / "fx2.json").write_text(json.dumps({"source_id": "fx2", "entries": [
        {"headword_gez": "ቃላት", "attach_headwords": ["ቃል"], "meaning_am": "ሙከራ-ቃል", "ref": "9",
         "forms": [{"form_gez": "ቃላት", "number": "plural"}]}]}), encoding="utf-8")
    db = out / "t.db"
    build_db.build(dev=False, threshold=0.85, out_path=db)
    conn = sqlite3.connect(db)
    row = conn.execute("SELECT meaning_am, meaning_am_source, meaning_en_source, license FROM lemmas "
                       "WHERE headword_gez='ቃል'").fetchone()
    assert row == ("ሙከራ-ቃል", "fx2", "fx", "public-domain")
    assert conn.execute("SELECT source_id FROM forms WHERE form_gez='ቃላት'").fetchone() == ("fx2",)
    assert conn.execute("SELECT COUNT(*) FROM lemmas WHERE meaning_am IS NOT NULL AND meaning_am_source IS NULL").fetchone() == (0,)
    assert "collection" in conn.execute("SELECT value FROM db_meta WHERE key='license_notice'").fetchone()[0]
