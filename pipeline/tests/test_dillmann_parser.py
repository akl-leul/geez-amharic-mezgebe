"""Parser test on a synthetic TEI entry that mirrors the DillmannData structure.

All text is placeholder (GLOSS-…, REF-…); only the markup shape matches the real files.
"""
from sources.betamasaheft_dillmann import parse_entry

TEI = """<TEI xmlns="http://www.tei-c.org/ns/1.0" xml:lang="la"><teiHeader><fileDesc><publicationStmt>
<availability><licence target="x">LICENCE-TEXT</licence></availability></publicationStmt></fileDesc></teiHeader>
<text><body><div><entry xml:id="Lfake" n="42">
  <form><foreign xml:lang="gez">ቃል፡ </foreign></form>
  <sense xml:lang="la" source="#dillmann" xml:id="Dmain">
    <gramGrp><pos expand="Substantivum">subst.</pos></gramGrp>, <lbl expand="pluralis">Pl.</lbl>
    <foreign xml:lang="gez">ቃላት፡</foreign>
    <sense n="1"><cit type="translation" xml:lang="la"><quote>GLOSS-A</quote></cit> text
       <foreign xml:lang="gez">ሐረግ፡ ፩</foreign> <ref cRef="Ps." loc="1,1">Ps. 1,1</ref>
       <sense n="a"><cit type="translation" xml:lang="la"><quote>GLOSS-A1</quote></cit></sense>
    </sense>
    <sense n="2"><cit type="translation" xml:lang="la"><quote>GLOSS-B </quote></cit>,
       <cit type="translation" xml:lang="la"><quote>GLOSS-C</quote></cit> <ref cRef="Gen. " loc="2,3">x</ref></sense>
  </sense>
</entry></div></body></text></TEI>""".encode("utf-8")


def test_parse_entry():
    r = parse_entry(TEI)
    assert r["headword_gez"] == "ቃል"                      # trailing ፡ stripped
    assert r["pos"] == "noun" and "subst." in r["pos_raw"]
    assert r["forms"] == [{"form_gez": "ቃላት", "number": "plural"}]
    # sense 1 keeps its own gloss AND its sub-sense; the gloss-less wrapper sense is not emitted
    assert [s["n"] for s in r["senses"]] == ["1", "1.a", "2"]
    s1, s1a, s2 = r["senses"]
    assert s1["definition_la"] == "GLOSS-A" and s1["citations"] == ["Ps. 1,1"] and s1["phrases_gez"] == ["ሐረግ፡ ፩"]
    assert s1a["definition_la"] == "GLOSS-A1" and s1a["citations"] == []   # no leakage between levels
    assert "GLOSS-A1" not in s1["note_la"]
    assert s2["definition_la"] == "GLOSS-B; GLOSS-C"
    assert s2["citations"] == ["Gen. 2,3"]
    assert r["ref"] == "Lfake" and r["lexicon_n"] == 42
    assert r["confidence"] >= 0.85 and r["issues"] is None
    assert r["licence_stated"] == "LICENCE-TEXT"
    assert r["root"] is None and r["meaning_am"] is None  # never inferred


def test_missing_gloss_goes_to_review():
    xml = TEI
    for q in (b"<quote>GLOSS-A</quote>", b"<quote>GLOSS-A1</quote>", b"<quote>GLOSS-B </quote>", b"<quote>GLOSS-C</quote>"):
        xml = xml.replace(q, b"")
    r = parse_entry(xml)
    # untagged text still counts as meaning: sense 1 keeps "text ... Ps. 1,1"
    assert r["confidence"] >= 0.85
    assert r["senses"][0]["gloss_untagged"] is True


def test_empty_sense_goes_to_review():
    xml = """<TEI xmlns="http://www.tei-c.org/ns/1.0"><text><body><entry xml:id="Lx">
      <form><foreign xml:lang="gez">ቃል</foreign></form>
      <sense source="#dillmann"><gramGrp><pos expand="nomen">n.</pos></gramGrp></sense></entry></body></text></TEI>""".encode()
    r = parse_entry(xml)
    assert r["pos"] == "noun"
    assert r["confidence"] < 0.85 and "no meaning text at all" in r["issues"]


def test_untagged_gloss_xref_and_pos_labels():
    xml = """<TEI xmlns="http://www.tei-c.org/ns/1.0"><text><body><entry xml:id="Ly">
      <form><foreign xml:lang="gez">ሀሀ</foreign></form>
      <sense source="#dillmann"><gramGrp><pos expand="adjectivum">adj.</pos></gramGrp> i.q.
        <foreign xml:lang="gez">ለለ፡</foreign>, <ref cRef="REF" loc="">REF</ref></sense></entry></body></text></TEI>""".encode()
    r = parse_entry(xml)
    assert r["pos"] == "adj"
    assert r["xref_gez"] == "ለለ"
    assert r["senses"][0]["definition_la"].startswith("adj. i.q.")


def test_non_pos_labels_ignored_and_proper_noun():
    xml = """<TEI xmlns="http://www.tei-c.org/ns/1.0"><text><body><entry xml:id="Lz">
      <form><foreign xml:lang="gez">ሀለ</foreign></form>
      <sense source="#dillmann"><gramGrp><pos expand="nomen proprium">n. pr.</pos></gramGrp>
        <gramGrp><pos expand="passivum">pass.</pos></gramGrp> TEXT</sense></entry></body></text></TEI>""".encode()
    r = parse_entry(xml)
    assert r["pos"] == "noun" and r["pos_detail"] == "proper"


def test_no_headword_returns_none():
    assert parse_entry(TEI.replace("ቃል፡ ".encode(), b"")) is None
