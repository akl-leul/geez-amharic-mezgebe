"""Source C (Amharic side): Flad's Psalterium Davidis aethiopice et amharice (Basel, 1872), OCR'd.

Scan: Universitäts- und Landesbibliothek Bonn, urn:nbn:de:hbz:5:1-8993 (IIIF manifest in raw/flad1872/).
The 1872 print is public domain; under German law (§ 68 UrhG) faithful scans of it carry no new rights.

The book prints Ge'ez and Amharic on facing pages with the SAME verse numbers on both sides. So:
  Amharic verse  --(same Flad verse, facing page)-->  Flad Ge'ez verse  --(text alignment)-->  HaCohen verse(s)
No versification table is invented: the pairing comes from the book's own layout and from aligning the
Ge'ez wording with HaCohen's verified text.

OCR uses raw/tessdata/flad.traineddata (fine-tuned on this book's Ge'ez pages by ocr.flad_train).
Every Amharic verse is OCR output: it goes into the DB as a translation with a confidence, and anything
uncertain (low OCR confidence, verse numbers that disagree, unpaired verses) goes to the review queue.

    python -m sources.flad_amharic
"""
from __future__ import annotations

import difflib
import json
import re
import statistics
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from mezgebe import records  # noqa: E402
from mezgebe.fetch import Fetcher  # noqa: E402
from mezgebe.normalize import normalize_text, search_key  # noqa: E402
from mezgebe.numerals import from_ethiopic  # noqa: E402
from ocr.flad_gt import MANIFEST, PSALM_CANVASES, RAW, Truth, letters, locate, ocr_pages, ocr_tsv  # noqa: E402
from ocr.layout import segment_from_tesseract  # noqa: E402
from sources.base import Extractor  # noqa: E402

SOURCE_ID = "flad1872_amharic"
MODEL = "flad"
NUMERAL_CH = re.compile(r"[፩-፼]")
HEADING = re.compile(r"መዝ.?ሙ.?ር")          # "መዝሙር" (Psalm), tolerant of one misread letter


def parse_numeral(word: str) -> int | None:
    digits = "".join(NUMERAL_CH.findall(word))
    try:
        return from_ethiopic(digits) if digits else None
    except ValueError:
        return None


def ocr_page_lines(img, layout_lines: list[dict]) -> list[dict]:
    """Segment with ocr.layout (stock-model line boxes + margin ink), then OCR each line's text crop with the
    fine-tuned model as a single line, as in training. Returns lines in reading order:
    {"text", "conf" (0..1, mean word confidence), "starts_verse", "box"}."""
    out = []
    for ln in segment_from_tesseract(img, layout_lines):
        x0, y0, x1, y1 = ln["text_box"]
        res = ocr_tsv(img[y0:y1, x0:x1], lang=MODEL, psm=7)
        words = [w for l in res for w, _ in l["words"]]
        confs = [c for l in res for c in l.get("confs", [])]
        if not words:
            continue
        out.append({"text": " ".join(words), "conf": (sum(confs) / len(confs) / 100) if confs else 0.0,
                    "starts_verse": ln["starts_verse"], "box": ln["box"]})
    return out


def parse_page(lines: list[dict]) -> list[dict]:
    """Turn a page's OCR'd lines into items in reading order:
       {"type": "heading"} or {"type": "verse", "text", "cont", "conf"}
    The page's first line is the running header (page number + psalm numbers) when it reads as "መዝሙር".
    A body line that reads as a short "መዝሙር ..." is a psalm heading. Verse starts come from the layout."""
    items: list[dict] = []
    for i, ln in enumerate(lines):
        text = ln["text"]
        box = list(ln.get("box") or [])
        short_heading = HEADING.search(text) and len(letters(text)) <= 8
        if i == 0 and short_heading:
            continue                                    # running header
        if short_heading:
            items.append({"type": "heading"})
            continue
        if ln["starts_verse"]:
            items.append({"type": "verse", "text": text, "cont": False, "conf": ln["conf"], "n": 1, "boxes": [box]})
        elif items and items[-1]["type"] == "verse":
            it = items[-1]
            it["text"] += " " + text
            it["boxes"].append(box)
            it["conf"] = (it["conf"] * it["n"] + ln["conf"]) / (it["n"] + 1)
            it["n"] += 1
        else:
            items.append({"type": "verse", "text": text, "cont": True, "conf": ln["conf"], "n": 1, "boxes": [box]})
    for it in items:
        if it["type"] == "verse":
            t = NUMERAL_CH.sub("", it["text"])
            t = re.sub(r"[^ሀ-፿\s]", "", t)      # stray marks (|, quotes) are not in the print
            it["text"] = normalize_text(re.sub(r"\s+", " ", t)).strip(" ፡")
    return items


def sequence(pages: list) -> list[dict]:
    """Walk pages in order, carrying psalm/verse counters across pages (a verse may continue onto the next
    page). Psalm and verse numbers here are by sequence in this book; they are only labels for the
    translation's own reference; the pairing with Ge'ez does not depend on them."""
    out: list[dict] = []
    psalm, verse = 0, 0
    for p, items in pages:
        for it in items:
            if it["type"] == "heading":
                psalm, verse = psalm + 1, 0
                continue
            if it["cont"] and out:
                prev = out[-1]
                prev["text"] = normalize_text(prev["text"] + " " + it["text"])
                prev["ocr_conf"] = min(prev["ocr_conf"], it["conf"])
                prev["regions"] += [[p, *b] for b in it.get("boxes", []) if b]
                if it.get("refs"):
                    prev["refs"] = list(dict.fromkeys((prev.get("refs") or []) + it["refs"]))
                    prev["share"] = min(prev.get("share", 1.0), it.get("share", 0.0))
                continue
            if not letters(it["text"]):
                continue                                   # nothing legible on this line
            verse += 1
            out.append({"psalm": psalm, "verse": verse, "text": it["text"], "flags": [], "page": p,
                        "ocr_conf": it["conf"], "refs": it.get("refs"), "share": it.get("share", 0.0),
                        "regions": [[p, *b] for b in it.get("boxes", []) if b]})
    return out


def align_gez_page(items: list[dict], truth: Truth, owner_of_letter: list) -> None:
    """Align a whole Flad Ge'ez page to HaCohen's text (robust even for one-word verses), then give every
    verse item the HaCohen (chapter, verse) refs its letters landed on: item["refs"], item["share"]."""
    P, owner = [], []
    for i, it in enumerate(items):
        if it["type"] != "verse":
            continue
        for c in letters(it["text"]):
            P.append(c)
            owner.append(i)
    if len(P) < 30:
        return
    best: dict[int, int] = {}
    for start in locate("".join(P), truth):
        lo = max(0, start - 300)
        W = truth.letters[lo:start + int(1.6 * len(P)) + 300]
        sm = difflib.SequenceMatcher(None, "".join(P), W, autojunk=False)
        m = {a + k: lo + b + k for a, b, n in sm.get_matching_blocks() for k in range(n)}
        if len(m) > len(best):
            best = m
    if len(best) < 0.5 * len(P):
        return
    for i, it in enumerate(items):
        if it["type"] != "verse":
            continue
        ks = [k for k, o in enumerate(owner) if o == i]
        hits = [best[k] for k in ks if k in best]
        refs = []
        for t in hits:
            r = owner_of_letter[t]
            if r not in refs:
                refs.append(r)
        it["refs"] = refs
        it["share"] = len(hits) / len(ks) if ks else 0.0


def gale_church(g_lens: list[int], a_lens: list[int], c: float, s2: float, band: int = 60,
                g_pages: list[int] | None = None, a_pages: list[int] | None = None,
                page_penalty: float = 8.0) -> list[tuple]:
    """Length-based bitext alignment (Gale & Church 1993) of two verse streams.
    Returns beads [(g_indexes, a_indexes)] covering both streams in order. Bead types and prior costs
    (-log probability, from Gale & Church): 1-1 0.12, 2-1/1-2 2.4, 2-2 4.6, 1-0/0-1 4.6."""
    import math
    INF = float("inf")
    n, m = len(g_lens), len(a_lens)
    moves = [(1, 1, 0.12), (2, 1, 2.4), (1, 2, 2.4), (2, 2, 4.6), (1, 0, 4.6), (0, 1, 4.6)]

    def match_cost(lg: int, la: int) -> float:
        if lg == 0 and la == 0:
            return 0.0
        mean = (lg + la / c) / 2
        delta = (la - c * lg) / math.sqrt(s2 * max(mean, 1))
        return delta * delta / 2

    cost = {(0, 0): 0.0}
    back = {}
    for i in range(n + 1):
        lo = max(0, int(i * m / max(n, 1)) - band)
        hi = min(m, int(i * m / max(n, 1)) + band)
        for j in range(lo, hi + 1):
            if (i, j) == (0, 0):
                continue
            best, arg = INF, None
            for di, dj, prior in moves:
                pi, pj = i - di, j - dj
                if pi < 0 or pj < 0 or (pi, pj) not in cost:
                    continue
                v = cost[(pi, pj)] + prior + match_cost(sum(g_lens[pi:i]), sum(a_lens[pj:j]))
                if g_pages is not None and di and dj:
                    # the book prints each Amharic verse facing its Ge'ez verse: penalise pairs that aren't
                    # on facing pages (a verse may run over a page break, so any overlap is enough)
                    gp = set(g_pages[pi:i])
                    if not any((p - 1) in gp for p in a_pages[pj:j]):
                        v += page_penalty
                if v < best:
                    best, arg = v, (pi, pj)
            if arg is not None:
                cost[(i, j)], back[(i, j)] = best, arg
    if (n, m) not in back and (n, m) != (0, 0):
        raise ValueError("alignment did not reach the end: widen the band")
    beads, ij = [], (n, m)
    while ij != (0, 0):
        pi, pj = back[ij]
        beads.append((list(range(pi, ij[0])), list(range(pj, ij[1]))))
        ij = (pi, pj)
    return beads[::-1]


class FladAmharicExtractor(Extractor):
    source_id = SOURCE_ID

    def extract(self) -> records.SourceFile:
        manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
        report = {r["canvas"]: r["kind"] for r in json.loads((RAW / "gt_report.json").read_text(encoding="utf-8"))}
        fetcher = Fetcher()
        gez_pages, am_pages = [], []
        # OCR'd lines are cached per model file, so re-running the pairing doesn't redo the OCR
        model_file = RAW.parent / "tessdata" / f"{MODEL}.traineddata"
        cache_p = RAW / f"lines_cache_{int(model_file.stat().st_mtime)}.json"
        if cache_p.exists():
            page_lines = {int(k): v for k, v in json.loads(cache_p.read_text(encoding="utf-8")).items()}
        else:
            layout_pages = ocr_pages(fetcher, manifest, PSALM_CANVASES, lang="amh")
            from concurrent.futures import ThreadPoolExecutor
            with ThreadPoolExecutor(max_workers=16) as ex:
                futs = {i: ex.submit(ocr_page_lines, *layout_pages[i]) for i in PSALM_CANVASES}
                page_lines = {i: futs[i].result() for i in PSALM_CANVASES}
            cache_p.write_text(json.dumps(page_lines, ensure_ascii=False), encoding="utf-8")
        for idx in PSALM_CANVASES:
            items = parse_page(page_lines[idx])
            (gez_pages if report.get(idx) == "gez" else am_pages).append((idx, items))
        hac = json.loads((ROOT / "out" / "hacohen_psalter.json").read_text(encoding="utf-8"))["sentences"]
        hac = sorted((s for s in hac if s["confidence"] >= 0.85), key=lambda s: (s["chapter"], s["verse"]))
        truth = Truth(ROOT / "out" / "hacohen_psalter.json")   # same filter and order as `hac`
        owner_of_letter = []
        for s_ in hac:
            owner_of_letter += [(s_["chapter"], s_["verse"])] * len(letters(s_["text_gez"]))
        for _, items in gez_pages:
            align_gez_page(items, truth, owner_of_letter)
        gez = sequence(gez_pages)
        am = sequence(am_pages)
        print(f"Flad Ge'ez verses {len(gez)}, Amharic verses {len(am)}")
        gmap = {(g["psalm"], g["verse"]): {"refs": g["refs"], "share": g["share"]} for g in gez if g.get("refs")}

        # Pair the two verse streams with Gale-Church length alignment over the whole book (robust to a
        # verse start missed on one side). Length ratio and variance are estimated from facing-page pairs
        # whose verse counts already agree.
        gl = [len(letters(g["text"])) for g in gez]
        al = [len(letters(x["text"])) for x in am]
        by_pg: dict[int, list[int]] = {}
        for k, g in enumerate(gez):
            by_pg.setdefault(g["page"], []).append(k)
        by_pa: dict[int, list[int]] = {}
        for k, x in enumerate(am):
            by_pa.setdefault(x["page"], []).append(k)
        sg = sa = 0
        resid = []
        agree_pages = set()
        for pa, ka in by_pa.items():
            kg = by_pg.get(pa - 1, [])
            if kg and len(kg) == len(ka):
                agree_pages.add(pa)
                for x, y in zip(kg, ka):
                    sg += gl[x]
                    sa += al[y]
        c = sa / max(sg, 1)
        for pa in agree_pages:
            for x, y in zip(by_pg[pa - 1], by_pa[pa]):
                if gl[x]:
                    resid.append((al[y] - c * gl[x]) ** 2 / gl[x])
        s2 = statistics.median(resid) * 1.5 if resid else 6.8
        print(f"Gale-Church: Amharic/Ge'ez length ratio {c:.2f}, variance {s2:.1f}, from {len(agree_pages)} pages")
        beads = gale_church(gl, al, c, s2, g_pages=[g["page"] for g in gez], a_pages=[x["page"] for x in am])
        kinds: dict[str, int] = {}
        translations, unpaired = [], 0
        for gi, ai in beads:
            kinds[f"{len(gi)}-{len(ai)}"] = kinds.get(f"{len(gi)}-{len(ai)}", 0) + 1
            if not ai:
                continue
            avs = [am[k] for k in ai]
            text = normalize_text(" ".join(x["text"] for x in avs))
            refs = []
            share = 1.0
            for k in gi:
                for r in gez[k].get("refs") or []:
                    if r not in refs:
                        refs.append(r)
                share = min(share, gez[k].get("share", 0.0))
            flags = []
            conf = 0.9
            if not gi or not refs:
                unpaired += 1
                flags.append("no matching Ge'ez verse")
                conf = 0.3
            else:
                if (len(gi), len(ai)) != (1, 1):
                    flags.append(f"{len(gi)} Ge'ez verse(s) : {len(ai)} Amharic verse(s)")
                    conf = 0.75
                if avs[0]["page"] not in agree_pages:
                    conf = min(conf, 0.8)
                if share < 0.65:
                    flags.append(f"Ge'ez side aligned weakly ({share:.0%})")
                    conf = min(conf, 0.6)
            ocr = min(x["ocr_conf"] for x in avs)
            conf = round(min(conf, ocr), 3)
            if ocr < 0.85:
                flags.append(f"OCR word confidence {ocr:.0%}")
            first = avs[0]
            translations.append({
                "lang": "am", "text": text,
                "targets": [{"scheme": "LXX-Rahlfs", "book": "PSA", "chapter": ch, "verse": v} for ch, v in refs],
                # identified by scan page and position: the Amharic psalm/verse numbers can't be read reliably
                # from the OCR, and the Ge'ez reference (targets) is what the app shows
                "ref": f"Flad1872 canvas {first['page']} item {first['verse']}" + (f"+{len(avs) - 1}" if len(avs) > 1 else ""),
                "own_ref": None,
                "page_canvas": first["page"], "confidence": conf, "issues": flags or None,
                # where the verse is printed: [canvas, x0, y0, x1, y1] per line (1600px-wide images), for review
                "regions": [r for x in avs for r in x["regions"]],
            })
        print("beads:", dict(sorted(kinds.items(), key=lambda kv: -kv[1])))
        print(f"translations {len(translations)}, unpaired {unpaired}")
        sf = records.SourceFile(SOURCE_ID, None, [], [])
        sf.translations = translations
        return sf


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding="utf-8")
    print("wrote", FladAmharicExtractor().run())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
