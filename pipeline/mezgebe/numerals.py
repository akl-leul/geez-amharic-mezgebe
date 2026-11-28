"""Ethiopic numerals (፩ ፪ ፫ … ፲ ፳ … ፻ ፼) ↔ integers. Purely structural (Unicode U+1369–U+137C).

Semantics: ፻ multiplies the digits just before it (or 1); ፼ multiplies everything before it.
  100 = ፻   200 = ፪፻   1100 = ፲፩፻   10000 = ፼   10100 = ፼፻   1000000 = ፻፼
"""
from __future__ import annotations

ONES = {chr(0x1369 + i): i + 1 for i in range(9)}          # ፩..፱
TENS = {chr(0x1372 + i): (i + 1) * 10 for i in range(9)}   # ፲..፺
HUNDRED = "፻"       # ፻
TEN_THOUSAND = "፼"  # ፼

_DIGITS = {**ONES, **TENS}


def is_numeral(ch: str) -> bool:
    return 0x1369 <= ord(ch) <= 0x137C


def _two_digits(n: int) -> str:
    tens, ones = divmod(n, 10)
    return (chr(0x1372 + tens - 1) if tens else "") + (chr(0x1369 + ones - 1) if ones else "")


def _pair(n: int, leading: bool) -> str:
    """Render 0..9999. A bare leading 1 before a multiplier is dropped (፻ not ፩፻)."""
    hi, lo = divmod(n, 100)
    s = ""
    if hi:
        s += ("" if hi == 1 else _two_digits(hi)) + HUNDRED
    s += _two_digits(lo)
    return s


def to_ethiopic(n: int) -> str:
    if n <= 0:
        raise ValueError("Ethiopic numerals have no zero or negatives")
    pairs: list[int] = []
    while n:
        n, p = divmod(n, 10000)
        pairs.append(p)
    out = ""
    for k in reversed(range(len(pairs))):
        p = pairs[k]
        if k > 0 and p == 1 and not out:
            pass  # leading 1 before ፼ is implicit
        elif p:
            out += _pair(p, leading=not out)
        if k > 0:
            out += TEN_THOUSAND
    return out


def from_ethiopic(s: str) -> int:
    result = 0  # everything already multiplied by ፼
    group = 0   # hundreds collected since the last ፼
    cur = 0     # digits since the last multiplier
    for ch in s:
        if ch in _DIGITS:
            cur += _DIGITS[ch]
        elif ch == HUNDRED:
            group += (cur or 1) * 100
            cur = 0
        elif ch == TEN_THOUSAND:
            result = ((result + group + cur) or 1) * 10000
            group = cur = 0
        else:
            raise ValueError(f"not an Ethiopic numeral: {ch!r}")
    return result + group + cur
