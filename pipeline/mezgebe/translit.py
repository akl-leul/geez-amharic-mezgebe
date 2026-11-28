"""Fidel → Latin transliteration (Beta maṣāḥǝft / EAE style), plus an ASCII search key.

Scheme (full table in docs/SCHEMA.md):
  vowel orders  1 ä · 2 u · 3 i · 4 a · 5 e · 6 ǝ · 7 o · 8 ʷa
  ቀደሰ → qädäsä     ቅዱስ → qǝdus     ቃል → qal

Limits (inherent to the script, documented for users):
  * Gemination is not written in fidel, so ቅዱስ gives qǝdus, not qǝddus.
  * A word-final 6th order is vowelless (ቃል → qal). Inside a word the 6th order is always
    written ǝ, even where it may be silent (ምድር → mǝdr). Word-internal rules belong to Phase 2.
"""
from __future__ import annotations

import unicodedata

from . import fidel
from .numerals import is_numeral

PUNCT = {
    "፠": "§",   # ፠ section mark
    "፡": " ",   # ፡ wordspace
    "።": ".",   # ። full stop
    "፣": ",",   # ፣ comma
    "፤": ";",   # ፤ semicolon
    "፥": ":",   # ፥ colon
    "፦": ":",   # ፦ preface colon
    "፧": "?",   # ፧ question mark
    "፨": "¶",   # ፨ paragraph separator
}


def syllable_to_latin(ch: str) -> str | None:
    s = fidel.parse(ch)
    if s is None:
        return None
    if s.labio:
        v = fidel.LABIO_VOWELS.get(s.order)
        return s.consonant + v if v else None
    if s.order == 7:
        return s.consonant + "ʷa"
    return s.consonant + fidel.VOWELS[s.order]


def transliterate(text: str) -> str:
    """Transliterate Ethiopic text. Non-Ethiopic characters pass through unchanged."""
    out: list[str] = []
    chars = [c for c in unicodedata.normalize("NFC", text) if c not in "፝፞፟"]
    for i, ch in enumerate(chars):
        lat = syllable_to_latin(ch)
        if lat is not None:
            nxt = chars[i + 1] if i + 1 < len(chars) else ""
            s = fidel.parse(ch)
            if s.order == 5 and not (nxt and fidel.is_syllable(nxt)):
                lat = lat[:-1]  # word-final ሳድስ is vowelless: ቃል → qal
            out.append(lat)
        elif ch in PUNCT:
            out.append(PUNCT[ch])
        elif is_numeral(ch):
            out.append(ch)  # numerals are converted by numerals.py when needed
        elif ch in "፝፞፟":
            continue  # combining marks (gemination / vowel length)
        else:
            out.append(ch)
    return " ".join("".join(out).split()) if out else ""


_ASCII_FOLD = str.maketrans({
    "ä": "a", "ǝ": "e", "ə": "e", "ʷ": "w", "ʾ": "", "ʿ": "", "'": "", "`": "",
    "š": "sh", "č": "ch", "ž": "zh", "ñ": "ny", "ǧ": "j", "ŋ": "ng",
})


def search_key_latin(text: str) -> str:
    """ASCII key so a user typing 'qadasa', 'qädäsä' or 'qedase' finds ቀደሰ.

    Laryngeals and emphatics are folded (ḥ ḫ → h, ś → s, ṣ́ ṣ → s, ṭ → t, q̱ → q, p̣ → p).
    Vowels ä/a/e/ǝ are folded to one letter so learners' spellings match.
    """
    t = unicodedata.normalize("NFC", text.lower()).translate(_ASCII_FOLD)
    t = unicodedata.normalize("NFD", t)
    t = "".join(c for c in t if not unicodedata.combining(c))
    t = t.replace("e", "a")  # ä/e/ǝ/a all fold together (learner tolerance)
    return " ".join(t.split())
