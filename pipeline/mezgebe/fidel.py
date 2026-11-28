"""Structure of the Ethiopic Unicode block (U+1200–U+137F).

Syllables are laid out in rows of 8: one row per consonant, one column per vowel
order (ግዕዝ ካዕብ ሣልስ ራብዕ ኃምስ ሳድስ ሳብዕ + the labialised 8th form). All of this is
derived from the Unicode layout itself, so no linguistic data is invented here.
"""
from __future__ import annotations

import unicodedata
from dataclasses import dataclass

BLOCK_START = 0x1200
SYLLABLE_END = 0x1357  # last regular 8-wide row is U+1350–U+1357 (ፐ row)

# Order names, Amharic first (traditional church terms), then English.
ORDER_NAMES = [
    ("ግዕዝ", "1st"),
    ("ካዕብ", "2nd"),
    ("ሣልስ", "3rd"),
    ("ራብዕ", "4th"),
    ("ኃምስ", "5th"),
    ("ሳድስ", "6th"),
    ("ሳብዕ", "7th"),
    ("ዲቃላ", "8th (labialised)"),
]

# Transliteration of each consonant row, indexed by (codepoint - 0x1200) // 8.
# Beta maṣāḥǝft / EAE conventions. Rows marked LABIO hold labiovelars.
ROW_CONSONANT = [
    "h", "l", "ḥ", "m", "ś", "r", "s", "š",      # ሀ ለ ሐ መ ሠ ረ ሰ ሸ
    "q", "qʷ", "q̱", "q̱ʷ", "b", "v", "t", "č",   # ቀ ቈ ቐ ቘ በ ቨ ተ ቸ
    "ḫ", "ḫʷ", "n", "ñ", "ʾ", "k", "kʷ", "x",     # ኀ ኈ ነ ኘ አ ከ ኰ ኸ
    "xʷ", "w", "ʿ", "z", "ž", "y", "d", "ḏ",      # ዀ ወ ዐ ዘ ዠ የ ደ ዸ
    "ǧ", "g", "gʷ", "ŋ", "ṭ", "č̣", "p̣", "ṣ",     # ጀ ገ ጐ ጘ ጠ ጨ ጰ ጸ
    "ṣ́", "f", "p",                               # ፀ ፈ ፐ
]

LABIO_ROWS = {9, 11, 17, 22, 24, 34}  # ቈ ቘ ኈ ኰ ዀ ጐ

# Rows that are Ge'ez proper (the 26 classical consonants). Others (ሸ ቸ ኘ ...) are Amharic additions.
GEEZ_ROWS = {0, 1, 2, 3, 4, 5, 6, 8, 9, 12, 14, 16, 17, 18, 20, 21, 22, 25, 26, 27, 29, 30, 33, 34, 36, 38, 39, 40, 41, 42}

VOWELS = ["ä", "u", "i", "a", "e", "ǝ", "o"]
# Labiovelar rows: column index -> vowel (columns 1, 6, 7 are unassigned in Unicode)
LABIO_VOWELS = {0: "ä", 2: "i", 3: "a", 4: "e", 5: "ǝ"}


@dataclass(frozen=True)
class Syllable:
    char: str
    row: int        # consonant row index
    order: int      # 0..7 (0 = ግዕዝ / 1st order)
    consonant: str  # Latin
    labio: bool


def is_ethiopic(ch: str) -> bool:
    cp = ord(ch)
    return 0x1200 <= cp <= 0x137F or 0x1380 <= cp <= 0x139F or 0x2D80 <= cp <= 0x2DDF or 0xAB00 <= cp <= 0xAB2F


def is_syllable(ch: str) -> bool:
    cp = ord(ch)
    if not (BLOCK_START <= cp <= SYLLABLE_END):
        return False
    try:
        return unicodedata.name(ch).startswith("ETHIOPIC SYLLABLE")
    except ValueError:  # unassigned code point
        return False


def parse(ch: str) -> Syllable | None:
    """Split a syllable into consonant row and vowel order. Returns None for non-syllables."""
    if not is_syllable(ch):
        return None
    off = ord(ch) - BLOCK_START
    row, order = divmod(off, 8)
    if row >= len(ROW_CONSONANT):
        return None
    return Syllable(ch, row, order, ROW_CONSONANT[row], row in LABIO_ROWS)


def compose(row: int, order: int) -> str | None:
    """Inverse of parse(): the character for (row, order), or None if unassigned."""
    if not (0 <= row < len(ROW_CONSONANT) and 0 <= order <= 7):
        return None
    ch = chr(BLOCK_START + row * 8 + order)
    return ch if is_syllable(ch) else None


def with_order(ch: str, order: int) -> str | None:
    """Same consonant, different vowel order (e.g. ቀ, 5 → ቅ). Used by the morphology engine."""
    s = parse(ch)
    return compose(s.row, order) if s else None
