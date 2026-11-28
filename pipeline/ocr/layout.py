"""Page layout for the Flad 1872 Psalter: printed lines, verse starts and numeral column, from the ink itself.

Tesseract's own page segmentation splits these lines unpredictably, so lines are found with projection
profiles instead, and each line's text is OCR'd on its own (--psm 7), which is how the model was trained.
"""
from __future__ import annotations

import numpy as np
import cv2


def _page_area(gray: np.ndarray) -> tuple[int, int, int, int]:
    """The printed page between the dark bands of the scan (gutter, cover edges, background).
    A strip of the FACING page often shows beyond the gutter; cropping at the innermost dark band near each
    edge removes it."""
    H, W = gray.shape
    mid_rows = gray[int(0.2 * H):int(0.8 * H)]
    col_mean = mid_rows.mean(axis=0)
    dark_c = col_mean < 90
    left = [x for x in range(int(0.35 * W)) if dark_c[x]]
    right = [x for x in range(int(0.65 * W), W) if dark_c[x]]
    x0 = (max(left) + 1) if left else 0
    x1 = min(right) if right else W
    row_mean = gray[:, x0:x1].mean(axis=1)
    dark_r = row_mean < 90
    top = [y for y in range(int(0.2 * H)) if dark_r[y]]
    bot = [y for y in range(int(0.8 * H), H) if dark_r[y]]
    y0 = (max(top) + 1) if top else 0
    y1 = min(bot) if bot else H
    m = 12
    return x0 + m, y0 + m, x1 - m, y1 - m


def _runs(mask: np.ndarray, min_len: int, max_gap: int) -> list[tuple[int, int]]:
    """Runs of True in a 1-D mask, merging gaps <= max_gap and dropping runs shorter than min_len."""
    runs, start = [], None
    for i, v in enumerate(mask):
        if v and start is None:
            start = i
        elif not v and start is not None:
            runs.append([start, i])
            start = None
    if start is not None:
        runs.append([start, len(mask)])
    merged = []
    for r in runs:
        if merged and r[0] - merged[-1][1] <= max_gap:
            merged[-1][1] = r[1]
        else:
            merged.append(r)
    return [(a, b) for a, b in merged if b - a >= min_len]


def segment_from_tesseract(gray: np.ndarray, layout_lines: list[dict]) -> list[dict]:
    """Same output as segment(), but built from Tesseract's (stock model) line boxes, which are sound at
    line level on these pages. A line starts a verse when something (the numeral) precedes its first real
    word and that word sits at the text column; the crop for text OCR starts at that first real word."""
    import re
    eth = re.compile(r"[ሀ-ፚ]")
    gutter_x0, _, gutter_x1, _ = _page_area(gray)
    rows = []
    for ln in layout_lines:
        # drop words beyond the gutter: a strip of the facing page often shows at the edge
        words = [(w, b) for w, b in ln["words"] if b[2] > gutter_x0 + 4 and b[0] < gutter_x1 - 4]
        if not words:
            continue
        bs = [b for _, b in words]
        ln = {**ln, "words": words, "box": (min(b[0] for b in bs), ln["box"][1], max(b[2] for b in bs), ln["box"][3])}
        k = next((i for i, (w, _) in enumerate(words) if len(eth.findall(w)) >= 2), None)
        if k is None:
            continue
        rows.append((ln, k, words[k][1][0]))
    if not rows:
        return []
    est_h = int(np.median([ln["box"][3] - ln["box"][1] for ln, _, _ in rows]))
    first_x = sorted(x for _, _, x in rows)
    text_col = first_x[len(first_x) // 4]           # most lines' first word sits at the text column
    W = gray.shape[1]
    ink = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)[1] > 0
    out = []
    for ln, k, tx in rows:
        x0, y0, x1, y1 = ln["box"]
        # a verse numeral = ink in the margin just left of the line's first real word (independent of how
        # Tesseract tokenised it); continuation lines have blank margin there
        mx0 = max(gutter_x0 + 4, int(tx - 3.5 * est_h))
        mx1 = int(tx - 0.4 * est_h)
        margin = ink[y0:y1, mx0:mx1] if mx1 > mx0 else np.zeros((1, 1), bool)
        has_numeral = margin.size > 0 and margin.mean() > 0.04
        starts = has_numeral and abs(tx - text_col) < 2 * est_h
        centered = tx > text_col + 3 * est_h and (W - x1) > 0.15 * W
        pad = 8
        out.append({"box": (x0, y0, x1, y1),
                    "text_box": (max(0, tx - pad), max(0, y0 - pad), min(W, x1 + pad), y1 + pad),
                    "starts_verse": bool(starts), "centered": bool(centered)})
    return out


def segment(gray: np.ndarray) -> list[dict]:
    """Return printed lines top to bottom:
       {"box": (x0,y0,x1,y1), "text_box": (x0,y0,x1,y1), "starts_verse": bool, "centered": bool}
    starts_verse: the line's ink begins in the numeral column (left of the text column).
    text_box excludes the numeral, so OCR sees only words, as in training."""
    X0, Y0, X1, Y1 = _page_area(gray)
    page = gray[Y0:Y1, X0:X1]
    ink = cv2.threshold(page, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)[1] > 0
    # columns inked down most of the page are scan borders / spine shadow, not text: blank them out
    ink[:, ink.mean(axis=0) > 0.5] = False
    # and trim to the span of columns that look like text
    text_cols = np.flatnonzero(ink.mean(axis=0) > 0.002)
    if len(text_cols):
        ink[:, :text_cols[0]] = False
    W = ink.shape[1]
    rows = ink.sum(axis=1) > max(3, 0.004 * W)
    est_h = 40
    lines = []
    for a, b in _runs(rows, min_len=12, max_gap=4):
        if b - a > 3 * est_h:          # two lines touching: split at the emptiest row in the middle third
            mid = a + (b - a) // 3 + int(np.argmin(ink[a + (b - a) // 3: b - (b - a) // 3].sum(axis=1)))
            parts = [(a, mid), (mid, b)]
        else:
            parts = [(a, b)]
        for p0, p1 in parts:
            cols = ink[p0:p1].sum(axis=0) > 0
            xs = np.flatnonzero(cols)
            if len(xs) < 10:
                continue
            lines.append({"y0": p0, "y1": p1, "x0": int(xs[0]), "x1": int(xs[-1]), "cols": cols})
    if not lines:
        return []
    est_h = int(np.median([l["y1"] - l["y0"] for l in lines]))
    lefts = np.array([l["x0"] for l in lines])
    # numeral column = leftmost cluster; text column = next cluster to the right
    num_col = np.percentile(lefts, 10)
    right_of = lefts[lefts > num_col + 0.6 * est_h]
    text_col = np.median(right_of[right_of < num_col + 6 * est_h]) if len(right_of) else num_col + 2 * est_h
    out = []
    for l in lines:
        starts = l["x0"] < (num_col + text_col) / 2
        centered = l["x0"] > text_col + 3 * est_h and (W - l["x1"]) > 0.15 * W
        tx0 = l["x0"]
        if starts:
            # skip the numeral: first horizontal gap wider than ~0.4 line heights after the left edge
            gaps = _runs(~l["cols"][l["x0"]:], min_len=max(6, int(0.4 * est_h)), max_gap=0)
            if gaps:
                tx0 = l["x0"] + gaps[0][1]
        pad = 8
        out.append({
            "box": (X0 + l["x0"], Y0 + l["y0"], X0 + l["x1"], Y0 + l["y1"]),
            "text_box": (X0 + max(0, tx0 - pad), Y0 + max(0, l["y0"] - pad),
                         X0 + min(W, l["x1"] + pad), Y0 + l["y1"] + pad),
            "starts_verse": bool(starts), "centered": bool(centered),
        })
    return out
