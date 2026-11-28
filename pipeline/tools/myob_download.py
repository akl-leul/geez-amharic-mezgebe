"""Download the Ge'ez PDFs listed in raw/myob/manifest.json (myorthodoxbooks.org/geez/) to raw/myob/NN.pdf.
Polite: one file at a time, 2 s apart; files already present are skipped. robots.txt allows /wp-content/uploads/."""
import json, sys, time
from pathlib import Path
import requests

D = Path(__file__).resolve().parents[1] / "raw" / "myob"
for it in json.loads((D / "manifest.json").read_text(encoding="utf-8")):
    if it["i"] == 0:          # handwriting practice book: letter shapes, no running text
        continue
    dst = D / f"{it['i']:02d}.pdf"
    if dst.exists() and dst.stat().st_size > 0:
        continue
    tmp = dst.with_suffix(".part")
    with requests.get(it["url"], headers={"User-Agent": "MezgebePipeline/0.1"}, stream=True, timeout=120) as r:
        r.raise_for_status()
        with tmp.open("wb") as f:
            for chunk in r.iter_content(1 << 20):
                f.write(chunk)
    tmp.rename(dst)
    print(f"{it['i']:02d} {dst.stat().st_size // 1024} KB {it['title']}", flush=True)
    time.sleep(2)
print("done", flush=True)
