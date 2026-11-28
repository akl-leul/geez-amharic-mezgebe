"""Local review tool: approve, fix or reject what the pipeline was unsure about.

    python -m review.server            # then open http://127.0.0.1:8765
    python -m review.server --port 9000

Reads  out/review_queue.csv (what needs a look) and out/<source>.json (the full records),
writes review/corrections.csv, which build_db.py applies on the next build. Runs on 127.0.0.1 only;
nothing is sent anywhere. Scan crops come from the page images already cached on disk.
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import os
import sys
import tempfile
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

OUT = ROOT / "out"
QUEUE = OUT / "review_queue.csv"
CORRECTIONS = ROOT / "review" / "corrections.csv"
PAGE = Path(__file__).with_name("index.html")
FIELDS = ["source_id", "ref", "action", "field", "value"]
_lock = threading.Lock()


class Store:
    """Everything the page needs, loaded once at start (re-run the server after a new build)."""

    def __init__(self):
        with QUEUE.open(encoding="utf-8-sig", newline="") as f:
            self.queue = list(csv.DictReader(f))
        self.records: dict[tuple[str, str], tuple[str, dict]] = {}
        for p in OUT.glob("*.json"):
            data = json.loads(p.read_text(encoding="utf-8"))
            sid = data.get("source_id")
            for kind in ("entries", "sentences", "translations"):
                for r in data.get(kind, []):
                    self.records[(sid, str(r.get("ref", "")))] = (kind, r)
        # Ge'ez Psalter verses for context, by (chapter, verse) in Rahlfs numbering
        self.verses: dict[tuple[int, int], str] = {}
        ps = OUT / "hacohen_psalter.json"
        if ps.exists():
            for s in json.loads(ps.read_text(encoding="utf-8"))["sentences"]:
                self.verses.setdefault((s["chapter"], s["verse"]), s["text_gez"])
        self.queue.sort(key=self._order)

    def _order(self, row):
        kind_rank = {"translation": 0, "sentence": 1, "entry": 2}.get(row["kind"], 3)
        _, rec = self.records.get((row["source_id"], row["ref"]), (None, {}))
        t = (rec.get("targets") or [{}])[0] if rec else {}
        return (kind_rank, t.get("chapter", rec.get("chapter", 0) or 0), t.get("verse", rec.get("verse", 0) or 0),
                row["ref"])

    def item(self, source_id: str, ref: str) -> dict:
        kind, rec = self.records.get((source_id, ref), (None, None))
        out = {"source_id": source_id, "ref": ref, "kind": kind, "record": rec,
               "decisions": decisions().get((source_id, ref), [])}
        if kind == "translations" and rec:
            tg = [(t["chapter"], t["verse"]) for t in rec.get("targets") or []]
            out["targets"] = [{"ref": f"PSA {c}:{v}", "gez": self.verses.get((c, v), "")} for c, v in tg]
            if tg:
                (c0, v0), (c1, v1) = tg[0], tg[-1]
                out["before"] = {"ref": f"PSA {c0}:{v0 - 1}", "gez": self.verses.get((c0, v0 - 1), "")}
                out["after"] = {"ref": f"PSA {c1}:{v1 + 1}", "gez": self.verses.get((c1, v1 + 1), "")}
        return out

    def verse(self, chapter: int, verse: int) -> str:
        return self.verses.get((chapter, verse), "")


def decisions() -> dict[tuple[str, str], list[dict]]:
    out: dict[tuple[str, str], list[dict]] = {}
    if CORRECTIONS.exists():
        with CORRECTIONS.open(encoding="utf-8", newline="") as f:
            for r in csv.DictReader(f):
                out.setdefault((r["source_id"], r["ref"]), []).append(r)
    return out


def save_decision(source_id: str, ref: str, rows: list[dict]) -> None:
    """Replace this item's rows in corrections.csv (written to a temp file, then swapped in)."""
    with _lock:
        all_rows = []
        if CORRECTIONS.exists():
            with CORRECTIONS.open(encoding="utf-8", newline="") as f:
                all_rows = [r for r in csv.DictReader(f) if (r["source_id"], r["ref"]) != (source_id, ref)]
        for r in rows:
            if r.get("action") not in ("approve", "fix", "reject"):
                raise ValueError(f"bad action {r.get('action')!r}")
            all_rows.append({"source_id": source_id, "ref": ref, "action": r["action"],
                             "field": r.get("field") or "", "value": r.get("value") or ""})
        CORRECTIONS.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp = tempfile.mkstemp(dir=CORRECTIONS.parent, suffix=".tmp")
        with os.fdopen(fd, "w", encoding="utf-8", newline="") as f:
            w = csv.DictWriter(f, fieldnames=FIELDS)
            w.writeheader()
            w.writerows(all_rows)
        os.replace(tmp, CORRECTIONS)


def crop_jpeg(canvas: int, box: tuple[int, int, int, int], pad: int = 6) -> bytes:
    import cv2
    from mezgebe.fetch import Fetcher
    from ocr.flad_gt import MANIFEST, canvas_image
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    img = canvas_image(Fetcher(), manifest, canvas)
    h, w = img.shape
    x0, y0, x1, y1 = box
    x0, y0, x1, y1 = max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + pad), min(h, y1 + pad)
    ok, buf = cv2.imencode(".jpg", img[y0:y1, x0:x1], [cv2.IMWRITE_JPEG_QUALITY, 85])
    return buf.tobytes()


class Handler(BaseHTTPRequestHandler):
    store: Store

    def log_message(self, *a):  # keep the console quiet
        pass

    def _send(self, code: int, body: bytes, ctype: str):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _json(self, obj, code: int = 200):
        self._send(code, json.dumps(obj, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8")

    def do_GET(self):
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        try:
            if u.path == "/":
                self._send(200, PAGE.read_bytes(), "text/html; charset=utf-8")
            elif u.path == "/api/queue":
                done = decisions()
                rows = [{**r, "status": (done[(r["source_id"], r["ref"])][0]["action"]
                                         if (r["source_id"], r["ref"]) in done else "open")}
                        for r in self.store.queue]
                self._json(rows)
            elif u.path == "/api/item":
                self._json(self.store.item(q["source"], q["ref"]))
            elif u.path == "/api/verse":
                self._json({"gez": self.store.verse(int(q["chapter"]), int(q["verse"]))})
            elif u.path == "/img":
                box = tuple(int(q[k]) for k in ("x0", "y0", "x1", "y1"))
                self._send(200, crop_jpeg(int(q["c"]), box), "image/jpeg")
            else:
                self._send(404, b"not found", "text/plain")
        except Exception as e:  # report to the page; never crash the server
            self._json({"error": f"{type(e).__name__}: {e}"}, 500)

    def do_POST(self):
        try:
            if urlparse(self.path).path != "/api/decide":
                return self._send(404, b"not found", "text/plain")
            n = int(self.headers.get("Content-Length") or 0)
            body = json.loads(self.rfile.read(n).decode("utf-8"))
            save_decision(body["source_id"], body["ref"], body.get("decisions") or [])
            self._json({"ok": True})
        except Exception as e:
            self._json({"error": f"{type(e).__name__}: {e}"}, 400)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8765)
    a = ap.parse_args()
    Handler.store = Store()
    srv = ThreadingHTTPServer(("127.0.0.1", a.port), Handler)
    print(f"Review tool: http://127.0.0.1:{a.port}  ({len(Handler.store.queue)} items in queue)", flush=True)
    srv.serve_forever()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
