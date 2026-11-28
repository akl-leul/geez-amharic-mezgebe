"""Parser and numbering tests on synthetic HTML shaped like the HaCohen Psalter pages (placeholder letters)."""
import pytest

from sources.hacohen_psalter import align_numberings, check_numbering, number_superscription, parse_psalm

PAGE = """<BODY><div>
<p align=center>መዝሙራት ፡ ዘዳዊት ።</p>
<p><b>Nr. Vers.:</b> Rahlf <a href="x.html">Ludolf</a></p>
<p><a href="y"><!--Cap.-->7<!--Cap.end --></a> ሀሀ ፡ ለለ ፤</p>
<p>ሐሐ ።</p>
<p><span style='x'>1</span> መመ ፡ ሠሠ ፤</p>
<p>ረረ ።</p>
<p><span>2</span> ሰሰ&nbsp;፡ ቀቀ ።</p>
<p>&nbsp;</p>
</div></BODY>"""


def test_parse_psalm():
    ch, v = parse_psalm(PAGE, expected=7)
    assert ch == 7
    assert v == [(0, "ሀሀ ፡ ለለ ፤ ሐሐ ።"), (1, "መመ ፡ ሠሠ ፤ ረረ ።"), (2, "ሰሰ ፡ ቀቀ ።")]


def test_verse_number_on_title_line():
    page = (PAGE.replace("<!--Cap.end --></a> ሀሀ", "<!--Cap.end --></a> <span>1</span> ሀሀ")
                .replace("<span style='x'>1</span>", "<span>2</span>", 1)
                .replace("<span>2</span> ሰሰ", "<span>3</span> ሰሰ"))
    _, v = parse_psalm(page)
    assert [n for n, _ in v] == [1, 2, 3]
    assert v[0][1].startswith("ሀሀ")          # no stray verse digit in the text


def test_duplicate_numbers_not_merged():
    _, v = parse_psalm(PAGE.replace("<span>2</span>", "<span>1</span>"))
    assert [n for n, _ in v] == [0, 1, 1]


def test_superscription_numbering():
    v, sup = number_superscription([(0, "T"), (1, "A"), (2, "B")])   # Ethiopic-only title (Ps 1)
    assert sup == 0 and [n for n, _ in v] == [0, 1, 2]
    v, sup = number_superscription([(0, "T"), (2, "A"), (3, "B")])   # Rahlfs counts the title as verse 1
    assert sup == 1 and [n for n, _ in v] == [1, 2, 3]
    assert number_superscription([(1, "A"), (2, "B")])[1] is None    # number already printed on title


def _nums(seq):
    return [(c["verse"], c["suspect"], c["suggested_verse"]) for c in check_numbering([(n, "x") for n in seq])]


def test_duplicate_typo_gets_suggestion():                # Ps 21 pattern
    assert _nums([13, 14, 14, 16]) == [(13, False, None), (14, False, None), (14, True, 15), (16, False, None)]


def test_shifted_block_resyncs():                         # Ps 36 pattern
    r = _nums([19, 20, 22, 24, 25, 24, 25, 26])
    # the second 24, 25 already fit the corrected sequence 19..26, so only three verses are flagged
    assert [s for _, _, s in r] == [None, None, 21, 22, 23, None, None, None]


def test_first_of_duplicate_pair():                       # Ps 101 pattern: 1, 3, 3, 4
    assert _nums([1, 3, 3, 4]) == [(1, False, None), (3, True, 2), (3, False, None), (4, False, None)]


def test_real_skip_flagged_without_suggestion():          # Ps 41 pattern: never re-joins
    assert _nums([4, 5, 7, 8, 9]) == [(4, False, None), (5, False, None), (7, True, None),
                                      (8, False, None), (9, False, None)]


def test_inline_verse_number_splits_line():                # Ps 17 / 59 pattern
    page = PAGE.replace("<p>ሐሐ ።</p>", "<p>ሐሐ ። <span>9</span> ዘዘ ።</p>")
    _, v = parse_psalm(page)
    assert v[:2] == [(0, "ሀሀ ፡ ለለ ፤ ሐሐ ።"), (9, "ዘዘ ።")]


def test_trailing_duplicate_gets_suggestion():           # Ps 46 / 71 / 115 pattern
    assert _nums([7, 8, 9, 9]) == [(7, False, None), (8, False, None), (9, False, None), (9, True, 10)]


def test_align_numberings():
    # same words, different verse divisions: primary splits the title off, other merges it into verse 1
    primary = [(1, "ሀሀ ፡ ለለ ።"), (2, "መመ ፡ ረረ ።"), (3, "ሰሰ ፡ ቀቀ ።")]
    other = [(1, "ሀሀ ፡ ለለ ። መመ ፡ ረረ ።"), (2, "ሰሰ ፡ ቀቀ ።")]
    assert align_numberings(primary, other) == {1: [1], 2: [1], 3: [2]}
    # a verse straddling two verses of the other scheme gets both
    assert align_numberings([(1, "ሀሀ ፡ ለለ ፡ መመ")], [(1, "ሀሀ"), (2, "ለለ ፡ መመ")]) == {1: [1, 2]}


def test_wrong_page_rejected():
    with pytest.raises(ValueError):
        parse_psalm(PAGE, expected=8)


def test_page_without_number_rejected():
    with pytest.raises(ValueError):
        parse_psalm("<p>ሀሀ</p>")


def test_gale_church_aligns_with_a_merged_verse():
    from sources.flad_amharic import gale_church
    g = [40, 30, 50, 20, 45]
    # Amharic ~1.3x longer; verses 2+3 were read as one (missed verse start)
    a = [52, 39 + 65, 26, 58]
    beads = gale_church(g, a, c=1.3, s2=6.8)
    assert beads == [([0], [0]), ([1, 2], [1]), ([3], [2]), ([4], [3])]


def test_gale_church_identity():
    from sources.flad_amharic import gale_church
    g = [10, 20, 30, 40]
    beads = gale_church(g, [13, 26, 39, 52], c=1.3, s2=6.8)
    assert all(len(x) == 1 and len(y) == 1 for x, y in beads) and len(beads) == 4
