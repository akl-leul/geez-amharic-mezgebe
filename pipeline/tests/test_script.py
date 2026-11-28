"""Tests for fidel structure, transliteration, normalization and numerals.

Expected values follow from the Unicode layout and the scheme in docs/SCHEMA.md. They are not lexical data.
"""
import pytest

from mezgebe import fidel, normalize as N, numerals, translit as T


# ---------- fidel structure ----------
def test_parse_orders():
    row = [fidel.parse(c) for c in "ቀቁቂቃቄቅቆ"]
    assert [s.order for s in row] == list(range(7))
    assert {s.consonant for s in row} == {"q"}


def test_compose_roundtrip_all_syllables():
    for cp in range(0x1200, 0x1358):
        ch = chr(cp)
        s = fidel.parse(ch)
        if s:
            assert fidel.compose(s.row, s.order) == ch


def test_with_order():
    assert fidel.with_order("ቀ", 5) == "ቅ"
    assert fidel.with_order("ተ", 3) == "ታ"
    assert fidel.with_order("x", 3) is None


def test_geez_has_26_base_consonants():
    base = fidel.GEEZ_ROWS - fidel.LABIO_ROWS
    assert len(base) == 26


# ---------- transliteration ----------
@pytest.mark.parametrize("gez,lat", [
    ("ቀደሰ", "qädäsä"),        # example from the project brief
    ("ቃል", "qal"),
    ("ቅዱስ", "qǝdus"),          # gemination is not written in fidel
    ("ሐዐ", "ḥäʿä"),
    ("ቋ", "qʷa"),              # labiovelar row
    ("ሏ", "lʷa"),              # 8th order
    ("ሰ፡ቀ።", "sä qä."),
])
def test_transliterate(gez, lat):
    assert T.transliterate(gez) == lat


def test_transliterate_passthrough():
    assert T.transliterate("abc 12") == "abc 12"


@pytest.mark.parametrize("typed", ["qadasa", "qädäsä", "qedese", "QADASA"])
def test_search_key_latin_tolerant(typed):
    assert T.search_key_latin(typed) == T.search_key_latin(T.transliterate("ቀደሰ"))


# ---------- normalization ----------
@pytest.mark.parametrize("variant,canon", [
    ("ሐ", "ሃ"), ("ኀ", "ሃ"), ("ሀ", "ሃ"), ("ሓ", "ሃ"), ("ሑ", "ሁ"), ("ኃ", "ሃ"),
    ("ሠ", "ሰ"), ("ሡ", "ሱ"),
    ("ዐ", "ኣ"), ("ዓ", "ኣ"), ("አ", "ኣ"), ("ዑ", "ኡ"),
    ("ፀ", "ጸ"), ("ፁ", "ጹ"),
])
def test_homophone_fold(variant, canon):
    assert N.search_key(variant) == canon


def test_display_keeps_spelling():
    assert N.normalize_text("ሐዐ") == "ሐዐ"


def test_ascii_colons_become_ethiopic():
    assert N.normalize_text("ቃል:ብርሃን::") == "ቃል፡ብርሃን።"
    assert N.normalize_text("ቃል፡፡") == "ቃል።"


def test_tokenize():
    assert N.tokenize("ወቃል፡ ብርሃን፣ ሰላም።") == ["ወቃል", "ብርሃን", "ሰላም"]
    assert N.tokenize("ቃል  ብርሃን") == ["ቃል", "ብርሃን"]


def test_split_sentences():
    assert N.split_sentences("ቃል፡ብርሃን። ሰላም፧ ") == ["ቃል፡ብርሃን።", "ሰላም፧"]


def test_search_key_strips_marks_and_punct():
    assert N.search_key("ቃ፟ል፡ ብርሐን።") == "ቃል ብርሃን"
    assert N.search_key("ብርሓን") == N.search_key("ብርሃን") == N.search_key("ብርሀን")


# ---------- numerals ----------
@pytest.mark.parametrize("n,s", [
    (1, "፩"), (9, "፱"), (10, "፲"), (23, "፳፫"), (99, "፺፱"),
    (100, "፻"), (101, "፻፩"), (200, "፪፻"), (1100, "፲፩፻"),
    (10000, "፼"), (10100, "፼፻"), (20000, "፪፼"), (1000000, "፻፼"), (100000000, "፼፼"),
])
def test_numerals(n, s):
    assert numerals.to_ethiopic(n) == s
    assert numerals.from_ethiopic(s) == n


def test_numeral_roundtrip():
    for n in list(range(1, 20001)) + [123456789, 100010000]:
        assert numerals.from_ethiopic(numerals.to_ethiopic(n)) == n
