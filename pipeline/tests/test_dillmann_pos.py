"""POS label table for Dillmann. Labels are Dillmann's own abbreviations, as they occur in DillmannData."""
from sources.betamasaheft_dillmann import assign_roots, map_pos


def test_assign_roots_by_lexicon_order():
    E = [
        {"ref": "c", "headword_gez": "C", "lexicon_n": 3, "is_root": False},
        {"ref": "a", "headword_gez": "A", "lexicon_n": 1, "is_root": True},
        {"ref": "b", "headword_gez": "B", "lexicon_n": 2, "is_root": False},
        {"ref": "d", "headword_gez": "A", "lexicon_n": 4, "is_root": True},   # homograph root: keyed by ref
        {"ref": "e", "headword_gez": "E", "lexicon_n": 5, "is_root": False},
    ]
    st = assign_roots(E)
    by = {e["ref"]: e for e in E}
    assert [by[r]["root_ref"] for r in "abcde"] == ["a", "a", "a", "d", "d"]
    assert st["roots"] == 2 and st["members"] == 3


def test_part_is_participle_not_particle():
    assert map_pos(["part."])["pos"] == "participle"
    assert map_pos(["particle"])["pos"] == "particle"


def test_first_explicit_label_wins_rest_kept():
    r = map_pos(["adj.", "subst."])
    assert r["pos"] == "adj" and r["pos_also"] == ["noun"]


def test_subjunctive_marks_verb_only_without_explicit_label():
    assert map_pos(["Subj."]) | {} == {**map_pos(["Subj."])}
    r = map_pos(["Subj."])
    assert r["pos"] == "verb" and r["pos_basis"].startswith("verb-form")
    assert map_pos(["Subj.", "n. ag."])["pos"] == "noun"


def test_details_and_spacing_variants():
    assert map_pos(["n. pr."])["pos_detail"] == "proper"
    assert map_pos(["n.pr."])["pos_detail"] == "proper"
    assert map_pos(["n. act."]) ["pos_detail"] == "action"
    assert map_pos(["pron. suff."])["pos"] == "pron"
    assert map_pos(["Infin. verb."])["pos"] == "verb"


def test_ignored_and_unknown_labels():
    r = map_pos(["pass.", "refl.", "zzz."])
    assert r["pos"] is None and r["pos_unknown_labels"] == ["zzz."]


def test_relative_has_detail_only():
    r = map_pos(["rel."])
    assert r["pos"] is None and r["pos_detail"] == "relative"
