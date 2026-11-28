"""OCR of the church books from myorthodoxbooks.org (manifest indices 1–18: ግጻዌ, ሰዓታት, ድርሳናት, ገድላት, ተአምረ ማርያም, …).

Layouts differ from book to book (two-page spreads, 1–4 columns, tables, manuscript photos), so every page goes
through the same general steps:
  1. landscape image → two pages, split at the binding (the strongest dark or blank band near the middle);
  2. each page → columns, split at a printed rule or at a wide blank gap between 25% and 75% of its width;
  3. each column is OCR'd (Tesseract amh) and stored with its share of Amharic-only letters, so that
     sources/myob_church.py can keep the Ge'ez columns and drop the Amharic ones.
Nothing is corrected by hand; quality filtering happens when the sentences are extracted.

    python -m ocr.church [indices…]      # default 1–18; writes raw/myob/ocr_church/NN.json, skips finished books
"""
from __future__ import annotations

import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from ocr.myob import AM_ONLY, D, find_rule, ocr_lines, render  # noqa: E402

OUT = D / "ocr_church"


def split_spread(a: np.ndarray) -> list[np.ndarray]:
    """Two pages side by side (landscape) → left and right page, cut at the binding."""
    h, w = a.shape
    if w < h * 1.15:
        return [a]
    band = a[int(h * 0.1):int(h * 0.9), int(w * 0.4):int(w * 0.6)]
    ink = (band < 128).mean(axis=0)
    dark, light = int(ink.argmax()), int(ink.argmin())
    x = int(w * 0.4) + (dark if ink[dark] > 0.5 else light)       # a black binding shadow, else the blank gutter
    return [a[:, :max(1, x - 10)], a[:, x + 10:]]


def split_columns(a: np.ndarray) -> list[np.ndarray]:
    """One page → its columns: at a printed rule, else at the widest blank vertical gap in the middle half."""
    h, w = a.shape
    if w < 600:
        return [a]
    x = find_rule(a)
    if x is not None:
        return [a[:, :x - 8], a[:, x + 8:]]
    body = a[int(h * 0.12):int(h * 0.92)] < 140
    ink = body.mean(axis=0)
    lo, hi = int(w * 0.25), int(w * 0.75)
    blank = ink[lo:hi] < 0.004
    best, run, start, bstart = 0, 0, 0, 0
    for i, b in enumerate(blank):
        if b:
            if run == 0:
                start = i
            run += 1
            if run > best:
                best, bstart = run, start
        else:
            run = 0
    if best >= max(12, int(w * 0.012)):                            # a real gutter, not a space between words
        cx = lo + bstart + best // 2
        return [a[:, :cx], a[:, cx:]]
    return [a]


def amharic_share_text(lines: list[tuple[int, str]]) -> float:
    eth = [c for _, t in lines for c in t if "ሀ" <= c <= "፿"]
    return round(sum(c in AM_ONLY for c in eth) / max(1, len(eth)), 4)


def page_job(args: tuple[str, int]) -> dict:
    pdf, page = args
    for _ in range(2):
        try:
            a = render(Path(pdf), page)
            cols = []
            for p_i, pg in enumerate(split_spread(a)):
                for c_i, col in enumerate(split_columns(pg)):
                    lines = ocr_lines(col, "amh")
                    cols.append({"part": p_i, "col": c_i, "am_share": amharic_share_text(lines), "lines": lines})
            return {"page": page, "columns": cols}
        except OSError as e:
            err = str(e)
    return {"page": page, "columns": [], "error": err}


def run_book(i: int, workers: int = 8) -> Path:
    import pypdfium2 as pdfium
    pdf = D / f"{i:02d}.pdf"
    doc = pdfium.PdfDocument(str(pdf))
    n = len(doc)
    doc.close()
    OUT.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(workers) as ex:
        pages = list(ex.map(page_job, [(str(pdf), p) for p in range(n)], chunksize=2))
    dst = OUT / f"{i:02d}.json"
    dst.write_text(json.dumps({"index": i, "pages": pages}, ensure_ascii=False), encoding="utf-8")
    return dst


if __name__ == "__main__":
    for st in (sys.stdout, sys.stderr):
        st.reconfigure(encoding="utf-8")
    todo = [int(a) for a in sys.argv[1:]] or list(range(1, 19))
    for i in todo:
        if (OUT / f"{i:02d}.json").exists():
            continue
        print("wrote", run_book(i), flush=True)
