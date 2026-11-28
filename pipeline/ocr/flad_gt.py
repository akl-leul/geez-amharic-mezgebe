"""Build OCR training lines for Flad's 1872 Psalter from its Ge'ez pages.

The Ge'ez pages are set in the same 1872 type as the Amharic pages. Their text is (nearly) the same as Ludolf's
Psalter, which we hold verified (sources/hacohen_psalter). So each Ge'ez line image can be paired with the
verified text it shows, giving ground truth to fine-tune Tesseract for this typeface.

Nothing here becomes dictionary data: these lines only train the OCR model. A line is kept only when the
first-pass OCR already agrees with the verified text (similarity >= MIN_SIM), so lines where Flad's edition
differs from Ludolf's are dropped, not "corrected".

    python -m ocr.flad_gt            # writes raw/flad1872/gt/*.png + *.gt.txt and gt_report.json
"""
from __future__ import annotations

import csv
import difflib
import io
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from mezgebe.fetch import Fetcher  # noqa: E402

RAW = ROOT / "raw" / "flad1872"
GT_DIR = RAW / "gt"
TESSDATA = ROOT / "raw" / "tessdata"
TESSERACT = os.environ.get("TESSERACT_EXE", r"C:\Program Files\Tesseract-OCR\tesseract.exe")
MANIFEST = RAW / "manifest.json"
PSALM_CANVASES = range(7, 403)        # "Psalterium Davidis" section of the Bonn scan
IMG_WIDTH = 1600
MIN_SIM = 0.60                        # line kept only if first-pass OCR already this close to the truth
PAGE_MIN_MATCH = 0.50                 # page treated as Ge'ez only if this share of its letters align

ETH_LETTER = re.compile(r"[\u1200-\u135a]")
NUMERAL = re.compile(r"[\u1369-\u137c]")


def letters(s: str) -> str:
    return "".join(ETH_LETTER.findall(s))


def canvas_image(fetcher: Fetcher, manifest: dict, idx: int, width: int = IMG_WIDTH) -> np.ndarray:
    svc = manifest["sequences"][0]["canvases"][idx]["images"][0]["resource"]["service"]["@id"]
    data = fetcher.get(f"{svc}/full/{width},/0/default.jpg")
    return cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_GRAYSCALE)


def ocr_tsv(img: np.ndarray, lang: str = "amh", psm: int = 4, tessdata: Path = TESSDATA) -> list[dict]:
    """Run Tesseract, return lines: {"box": (x0,y0,x1,y1), "words": [(text, (x0,y0,x1,y1))]}."""
    ok, png = cv2.imencode(".png", img)
    # one thread per Tesseract process: we run many pages in parallel instead
    env = {**os.environ, "TESSDATA_PREFIX": str(tessdata), "OMP_THREAD_LIMIT": "1"}
    r = subprocess.run([TESSERACT, "stdin", "stdout", "-l", lang, "--psm", str(psm), "-c", "tessedit_create_tsv=1"],
                       input=png.tobytes(), capture_output=True, env=env, check=True)
    rows = list(csv.DictReader(io.StringIO(r.stdout.decode("utf-8", "replace")), delimiter="\t",
                               quoting=csv.QUOTE_NONE))
    lines: dict[tuple, dict] = {}
    for w in rows:
        if w.get("level") != "5" or not (w.get("text") or "").strip():
            continue
        key = (w["block_num"], w["par_num"], w["line_num"])
        x, y, ww, hh = (int(w[k]) for k in ("left", "top", "width", "height"))
        ln = lines.setdefault(key, {"words": [], "confs": []})
        ln["words"].append((w["text"], (x, y, x + ww, y + hh)))
        ln["confs"].append(float(w.get("conf") or 0))
    out = []
    for ln in lines.values():
        bs = [b for _, b in ln["words"]]
        ln["box"] = (min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs))
        out.append(ln)
    return sorted(out, key=lambda l: (l["box"][1], l["box"][0]))


def strip_numeral(line: dict) -> dict | None:
    """Drop a leading verse numeral (e.g. "፲፭፡"), which the truth text doesn't contain at that spot."""
    words = list(line["words"])
    while words and (NUMERAL.search(words[0][0]) or not letters(words[0][0])):
        words.pop(0)
    if not words:
        return None
    bs = [b for _, b in words]
    return {"words": words, "box": (min(b[0] for b in bs), line["box"][1], max(b[2] for b in bs), line["box"][3]),
            "text": " ".join(t for t, _ in words)}


class Truth:
    """The verified Ludolf Psalter as one stream, with letter-index -> text-position mapping."""

    def __init__(self, psalter_json: Path):
        S = json.loads(psalter_json.read_text(encoding="utf-8"))["sentences"]
        S = sorted((s for s in S if s["confidence"] >= 0.85), key=lambda s: (s["chapter"], s["verse"]))
        self.text = " ".join(s["text_gez"] for s in S)
        self.pos = [i for i, c in enumerate(self.text) if ETH_LETTER.match(c)]
        self.letters = "".join(self.text[i] for i in self.pos)

    def crosses_stop(self, a: int, b: int) -> bool:
        """True if a sentence-ending mark (። or ፤) lies between letters a and b."""
        return any(c in "።፤" for c in self.text[self.pos[a]:self.pos[b]])

    def span_text(self, a: int, b: int) -> str:
        """Printed-style text from letter a to letter b inclusive, plus trailing punctuation."""
        s, e = self.pos[a], self.pos[b] + 1
        # take following spaces + punctuation marks (\u1361 \u1362 \u1363 \u1364 \u1365 \u1366), stop at the next letter
        m = re.match(r"[\s\u1361-\u1366]*", self.text[e:])
        tail = m.group(0).rstrip() if m else ""
        return re.sub(r"\s+", " ", self.text[s:e] + tail).strip()


def locate(P: str, truth: Truth, k: int = 5, bin_size: int = 1500) -> list[int]:
    """Find where a page's OCR letters sit in the truth stream, independent of any cursor: every k-letter
    shingle of the page votes for the page start it implies. Returns refined start estimates (median of the
    votes in each of the strongest bins), best first; empty if no region is convincing.
    Several candidates, because psalms share stock phrases (e.g. Ps 95 and 97)."""
    if not hasattr(truth, "_shingles"):
        idx: dict[str, list[int]] = {}
        L = truth.letters
        for i in range(len(L) - k + 1):
            idx.setdefault(L[i:i + k], []).append(i)
        truth._shingles = idx
    votes: dict[int, list[int]] = {}
    for i in range(len(P) - k + 1):
        hits = truth._shingles.get(P[i:i + k], [])
        if 0 < len(hits) <= 20:                      # ignore very common shingles (እግዚአብሔር etc.)
            for h in hits:
                votes.setdefault((h - i) // bin_size, []).append(h - i)
    ranked = sorted(votes, key=lambda b: len(votes[b]), reverse=True)[:3]
    out = []
    for b in ranked:
        v = sorted(votes[b])
        if len(v) >= max(8, 0.05 * len(P)):
            out.append(max(0, v[len(v) // 2]))
    return out


def align_page(lines: list[dict], truth: Truth, cursor: int, window: int = 4000):
    """Return (pairs [(line, gt_text, sim)], new cursor, page match share)."""
    P, owner = [], []
    for i, ln in enumerate(lines):
        for c in letters(ln["text"]):
            P.append(c)
            owner.append(i)
    if len(P) < 30:
        return [], cursor, 0.0
    best_map: dict[int, int] = {}
    for start in locate("".join(P), truth):
        # tight window around the page's own length, so repeated phrases elsewhere can't capture the match
        lo = max(0, start - 300)
        W = truth.letters[lo:start + int(1.6 * len(P)) + 300]
        sm = difflib.SequenceMatcher(None, "".join(P), W, autojunk=False)
        mapping = {}
        for a, b, n in sm.get_matching_blocks():
            for k in range(n):
                mapping[a + k] = lo + b + k
        if len(mapping) > len(best_map):
            best_map = mapping
    mapping = best_map
    share = len(mapping) / len(P)
    if share < PAGE_MIN_MATCH:
        return [], cursor, share
    # per line: truth span of its aligned letters, plus how many OCR letters at its head/tail did not align
    spans: list[tuple[int, int, int, int] | None] = []
    for i in range(len(lines)):
        idx = [k for k, o in enumerate(owner) if o == i]
        mk = [k for k in idx if k in mapping]
        if len(idx) < 6 or len(mk) < 0.6 * len(idx):
            spans.append(None)
            continue
        a, b = mapping[mk[0]], mapping[mk[-1]]
        n_head, n_tail = mk[0] - idx[0], idx[-1] - mk[-1]
        spans.append((a, b, n_head, n_tail) if a <= b else None)
    pairs = []
    for i, ln in enumerate(lines):
        if spans[i] is None:
            continue
        a, b, n_head, n_tail = spans[i]
        # unaligned edge letters are misread letters that ARE on the line: widen the truth span by that many,
        # but never into the neighbouring lines' text
        prev_b = next((s[1] for s in reversed(spans[:i]) if s), -1)
        next_a = next((s[0] for s in spans[i + 1:] if s), len(truth.letters))
        lo, hi = max(a - n_head, prev_b + 1), min(b + n_tail, next_a - 1)
        # don't widen across a sentence end (። ፤): Flad prints the psalm titles elsewhere, so text after a
        # verse end may not be on this page at all
        while lo < a and truth.crosses_stop(lo, a):
            lo += 1
        while hi > b and truth.crosses_stop(b, hi):
            hi -= 1
        a, b = lo, hi
        if b < a or b - a > 2.0 * (n_head + n_tail + len(letters(ln["text"]))):  # implausible span: skip
            continue
        gt = truth.span_text(a, b)
        sim = difflib.SequenceMatcher(None, letters(ln["text"]), letters(gt), autojunk=False).ratio()
        if sim >= MIN_SIM:
            pairs.append((ln, gt, sim))
    return pairs, max(mapping.values()) + 1, share


def ocr_pages(fetcher: Fetcher, manifest: dict, canvases, lang: str = "amh", workers: int = 16) -> dict:
    """OCR many canvases in parallel (images are cached on disk by the fetcher). Returns {idx: (img, lines)}."""
    from concurrent.futures import ThreadPoolExecutor
    imgs = {i: canvas_image(fetcher, manifest, i) for i in canvases}   # cached: no network after the first run
    with ThreadPoolExecutor(max_workers=workers) as ex:
        futs = {i: ex.submit(ocr_tsv, imgs[i], lang) for i in canvases}
        done = {}
        for n, i in enumerate(canvases):
            done[i] = (imgs[i], futs[i].result())
            if n % 50 == 0:
                print(f"  OCR {n}/{len(canvases)}", flush=True)
    return done


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    truth = Truth(ROOT / "out" / "hacohen_psalter.json")
    fetcher = Fetcher()
    GT_DIR.mkdir(parents=True, exist_ok=True)
    cursor, report = 0, []
    pages = ocr_pages(fetcher, manifest, PSALM_CANVASES)
    for idx in PSALM_CANVASES:
        img, raw_lines = pages[idx]
        lines = [l for l in (strip_numeral(x) for x in raw_lines) if l]
        pairs, new_cursor, share = align_page(lines, truth, cursor)
        kind = "gez" if pairs else "other"
        if pairs:
            cursor = new_cursor
        for j, (ln, gt, sim) in enumerate(pairs):
            x0, y0, x1, y1 = ln["box"]
            pad = 8
            crop = img[max(0, y0 - pad):y1 + pad, max(0, x0 - pad):x1 + pad]
            stem = GT_DIR / f"c{idx:03d}_l{j:02d}"
            cv2.imwrite(str(stem.with_suffix(".png")), crop)
            stem.with_suffix(".gt.txt").write_text(gt + "\n", encoding="utf-8")
        report.append({"canvas": idx, "kind": kind, "page_match": round(share, 3), "lines_kept": len(pairs),
                       "lines_total": len(lines)})
        print(f"canvas {idx}: {kind:<5} match {share:.0%}  kept {len(pairs)}/{len(lines)}", flush=True)
    (RAW / "gt_report.json").write_text(json.dumps(report, indent=1), encoding="utf-8")
    gez = [r for r in report if r["kind"] == "gez"]
    print(f"Ge'ez pages {len(gez)}, other {len(report) - len(gez)}, lines {sum(r['lines_kept'] for r in gez)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
