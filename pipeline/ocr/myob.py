"""OCR of the Ge'ez books from myorthodoxbooks.org (scanned PDFs, owner decision 2026-11-28).

The New Testament books there are the Ethiopian Orthodox Church's bilingual edition: Ge'ez in the left column, the
Amharic translation in the right, split by a double rule; verse numbers (Ethiopic numerals) stand in the outer margins
(left of the Ge'ez, right of the Amharic); chapters start with "ምዕራፍ ፫". Per page:
  1. render at 300 dpi, find the vertical rule, OCR each column (Tesseract, model chosen in the pilot);
  2. cut each column at its verse numbers; pair Ge'ez and Amharic verses with the same chapter and number.
Pages without a rule (the church books) are OCR'd as one text and give Ge'ez lines only.
OCR is never corrected by hand here: every sentence is marked as unproofread OCR.

    python -m ocr.myob 19 20 21        # manifest indices (raw/myob/manifest.json); writes raw/myob/ocr/NN.json
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from mezgebe.numerals import from_ethiopic  # noqa: E402

D = ROOT / "raw" / "myob"
OUT = D / "ocr"
TESS = os.environ.get("TESSERACT_EXE", r"C:\Program Files\Tesseract-OCR\tesseract.exe")
TESSDATA = ROOT / "raw" / "tessdata"
NUM = r"[፩-፼]+"
ETH = re.compile(r"[\u1200-\u137F]")


def render(pdf: Path, page: int):
    import pypdfium2 as pdfium
    doc = pdfium.PdfDocument(str(pdf))
    try:
        pg = doc[page]
        img = pg.render(scale=300 / 72).to_pil().convert("L")
        pg.close()
        return np.asarray(img)
    finally:
        doc.close()


def find_rule(a: np.ndarray) -> int | None:
    """x of the vertical column rule in the middle 30% of the page. The scanned rule is faint and broken, so it is
    found as a thin peak: a pixel column much darker than the area 10–30 px either side of it."""
    h, w = a.shape
    x0 = int(w * 0.35)
    band = a[int(h * 0.15):int(h * 0.92), x0:int(w * 0.65)] < 160
    d = band.sum(axis=0) / band.shape[0]
    best, bx = 0.0, None
    for x in range(30, len(d) - 30):
        around = (d[x - 30:x - 10].mean() + d[x + 10:x + 30].mean()) / 2
        prom = d[x] - around
        if prom > best:
            best, bx = prom, x
    return x0 + bx if bx is not None and best > 0.08 else None


def ocr_lines(a: np.ndarray, lang: str = "amh") -> list[tuple[int, str]]:
    """[(top y, line text)] from Tesseract's TSV output, in reading order."""
    from PIL import Image
    import io
    buf = io.BytesIO()
    Image.fromarray(a).save(buf, format="PNG")
    r = subprocess.run([TESS, "stdin", "stdout", "-l", lang, "--psm", "4", "-c", "tessedit_create_tsv=1"],
                       input=buf.getvalue(), capture_output=True,
                       env={**os.environ, "TESSDATA_PREFIX": str(TESSDATA), "OMP_THREAD_LIMIT": "1"})
    lines: dict[tuple, list] = {}
    for row in r.stdout.decode("utf-8", "ignore").splitlines()[1:]:
        f = row.split("	")
        if len(f) < 12 or not f[11].strip() or f[0] != "5":
            continue
        key = (int(f[2]), int(f[3]), int(f[4]))                      # block, paragraph, line
        lines.setdefault(key, [int(f[7]), []])[1].append(f[11])
    return sorted((top, " ".join(ws)) for top, ws in lines.values())


def clean_line(s: str) -> str:
    s = re.sub(r"[^ሀ-፿\s?!]", " ", s)          # OCR noise: Latin letters, stray marks
    return re.sub(r"\s+", " ", s).strip()


# Bible cross-references printed inside the Amharic column ("ማቴ ፲፪ ፡ ፩-፰ ።")
XREF = re.compile(r"(?:ማቴ|ማር|ሉቃ|ዮሐ|ሐዋ|ሮሜ|ቆሮ|ገላ|ኤፌ|ፊል|ቈላ|ቆላ|ተሰ|ጢሞ|ቲቶ|ዕብ|ያዕ|ጴጥ|ይሁ|ራእ|ዘፍ|ዘፀ|ዘሌ|ዘኁ|ዘዳ|ኢያ|መሳ|ሳሙ|ነገ|ዜና|መዝ|ምሳ|ኢሳ|ኤር|ሕዝ|ዳን|ሆሴ|ዮና|ሚል|ዘካ)"
                  r"[\s፡]*" + NUM + r"(?:[\s፡፣፥:,\-–]*" + NUM + r")*[\s።፤]*")


def verse_starts(lines: list[tuple[int, str]], number_side: str, strip_xref: bool = False):
    """Split a column into blocks that start at a margin numeral: [(top y, chapter or None, text)]. The numeral's value
    is not trusted (OCR misreads small numerals); only its position marks where a verse begins."""
    out: list[list] = []
    chapter = None
    for top, raw in lines:
        line = clean_line(XREF.sub(" ", raw) if strip_xref else raw)
        if not line:
            continue
        m = re.search(rf"ምዕራፍ\s*({NUM})", line)
        if m:
            try:
                chapter = from_ethiopic(m.group(1))
            except Exception:
                pass
            continue
        if line.startswith("ክፍል") or "ኦርቶዶክስ" in line or "ወንጌል" in line and len(line) < 25:
            continue                                               # section titles, running headers
        m = re.match(rf"^{NUM}\s+(.*)$", line) if number_side == "left" else re.match(rf"^(.*?)\s+{NUM}$", line)
        if m and m.group(1):
            out.append([top, chapter, m.group(1)])
        elif out:
            out[-1][2] += " " + line
    return [(t, c, re.sub(r"\s+", " ", x).strip()) for t, c, x in out]


def page_job(args: tuple[str, int, str]) -> dict:
    pdf, page, lang = args
    for attempt in range(2):                        # pdfium can run out of memory under load: retry once, then skip
        try:
            return _page_job(pdf, page, lang)
        except OSError as e:
            err = str(e)
    return {"page": page, "two_column": False, "lines": [], "error": err}


def _page_job(pdf: str, page: int, lang: str) -> dict:
    a = render(Path(pdf), page)
    x = find_rule(a)
    if x is None:
        return {"page": page, "two_column": False, "lines": ocr_lines(a, lang)}
    return {"page": page, "two_column": True, "gez": ocr_lines(a[:, :x - 8], lang), "am": ocr_lines(a[:, x + 8:], "amh")}


AM_ONLY = set("ሸሹሺሻሼሽሾቸቹቺቻቼችቾኘኙኚኛኜኝኞኸኹኺኻኼኽኾዠዡዢዣዤዥዦጀጁጂጃጄጅጆጨጩጪጫጬጭጮ")


def amharic_share(lines: list[tuple[int, str]]) -> float:
    eth = [c for _, t in lines for c in t if "ሀ" <= c <= "፿"]
    return sum(c in AM_ONLY for c in eth) / max(1, len(eth))


def pair_page(p: dict, tol: int = 45) -> list[dict]:
    """Ge'ez and Amharic verses that start at the same height (±tol px at 300 dpi; a text line is ~60 px)."""
    if not p.get("two_column"):
        return []
    left, right = p["gez"], p["am"]
    # The Ge'ez column is the one with fewer Amharic-only letters (ሸ ቸ ኘ ኸ ዠ ጀ ጨ do not occur in Ge'ez).
    if amharic_share(left) > amharic_share(right):
        left, right = right, left
        g = verse_starts(left, "right")
        a = verse_starts(right, "left", strip_xref=True)
    else:
        g = verse_starts(left, "left")
        a = verse_starts(right, "right", strip_xref=True)
    out, used = [], set()
    for top, ch, gez in g:
        best = min(((abs(t2 - top), k) for k, (t2, _, _) in enumerate(a) if k not in used), default=None)
        am = None
        if best and best[0] <= tol:
            used.add(best[1])
            am = a[best[1]][2]
        out.append({"page": p["page"], "chapter": ch, "gez": gez, "am": am})
    return out


def run_book(i: int, workers: int = 12, lang: str = "amh") -> Path:
    import pypdfium2 as pdfium
    pdf = D / f"{i:02d}.pdf"
    n = len(pdfium.PdfDocument(str(pdf)))
    OUT.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(workers) as ex:
        pages = list(ex.map(page_job, [(str(pdf), p, lang) for p in range(n)]))
    dst = OUT / f"{i:02d}.json"
    dst.write_text(json.dumps({"index": i, "pages": pages}, ensure_ascii=False), encoding="utf-8")
    return dst


if __name__ == "__main__":
    for st in (sys.stdout, sys.stderr):
        st.reconfigure(encoding="utf-8")
    todo = [int(a) for a in sys.argv[1:]] or sorted(int(f.stem) for f in D.glob("[0-9][0-9].pdf"))
    for i in todo:
        if (OUT / f"{i:02d}.json").exists():
            continue
        print("wrote", run_book(i, workers=8), flush=True)
