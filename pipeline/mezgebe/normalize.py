"""Text normalization and tokenization for Ge'ez.

Two layers, never mixed:
  * normalize_text(): what we STORE and DISPLAY. NFC, tidy punctuation. Spelling is untouched,
    because ሀ/ሐ/ኀ etc. are distinct in Ge'ez.
  * search_key():     what we INDEX. Homophone letters folded (ሐ ኀ → ሀ, ሠ → ሰ, ዐ → አ, ፀ → ጸ),
    1st/4th order of ሀ and አ merged (ሀ → ሃ, አ → ኣ), combining marks and punctuation removed.
"""
from __future__ import annotations

import re
import unicodedata

from . import fidel

WORDSPACE = "፡"   # ፡
FULLSTOP = "።"    # ።
SENTENCE_PUNCT = "።፧"          # ። ፧
TOKEN_SEPARATORS = "፡።፣፤፥፦፧፨፠"

# consonant-row folding for search (row index → canonical row index)
_ROW_FOLD = {
    2: 0,    # ሐ → ሀ
    16: 0,   # ኀ → ሀ
    4: 6,    # ሠ → ሰ
    26: 20,  # ዐ → አ
    40: 39,  # ፀ → ጸ
}
# Labiovelar ኈ (ḫʷ) has no ሀ-row counterpart; it is left unfolded on purpose.

_ETH = r"ሀ-፿"
_ASCII_COLON_RE = re.compile(rf"(?<=[{_ETH}])\s*(::|:)\s*(?=[{_ETH}]|$)")
_DOUBLE_WORDSPACE_RE = re.compile(r"፡\s*፡")
_TOKEN_SPLIT_RE = re.compile(rf"[\s{TOKEN_SEPARATORS}]+")


def normalize_text(text: str) -> str:
    """Display/storage normalization. Keeps the original spelling."""
    t = unicodedata.normalize("NFC", text)
    # typists often write ::  for ። and : for ፡ ; and ፡፡ for ።
    t = _ASCII_COLON_RE.sub(lambda m: FULLSTOP if m.group(1) == "::" else WORDSPACE, t)
    t = _DOUBLE_WORDSPACE_RE.sub(FULLSTOP, t)
    t = re.sub(r"[ \t ]+", " ", t)
    return t.strip()


def tokenize(text: str) -> list[str]:
    """Split into word tokens on ፡ ። ፣ ፤ ፥ ፦ ፧ ፨ and whitespace. Punctuation is dropped."""
    return [tok for tok in _TOKEN_SPLIT_RE.split(normalize_text(text)) if tok]


def split_sentences(text: str) -> list[str]:
    t = normalize_text(text)
    parts = re.split(rf"(?<=[{SENTENCE_PUNCT}])\s*", t)
    return [p.strip() for p in parts if p.strip()]


# After row folding, the 1st and 4th orders of the laryngeal rows sound alike and are mixed
# in everyday spelling (ሀ/ሃ, አ/ኣ), so the search key maps 1st → 4th for these rows.
_LARYNGEAL_ROWS = {0, 20}


def fold_char(ch: str) -> str:
    s = fidel.parse(ch)
    if s is None:
        return ch
    row = _ROW_FOLD.get(s.row, s.row)
    order = 3 if (row in _LARYNGEAL_ROWS and s.order == 0) else s.order
    return fidel.compose(row, order) or ch


def search_key(text: str) -> str:
    """Index/search key: homophones folded, marks and punctuation removed, tokens space-joined."""
    t = normalize_text(text)
    t = "".join(c for c in t if c not in "፝፞፟")
    t = "".join(fold_char(c) for c in t)
    return " ".join(tokenize(t))
