"""Write the church-book OCR progress to app/public/ocr-progress.json every 10 s (for the live page
app/public/ocr-progress.html; dev only). Stops by itself when all 18 books are done."""
import json, time
from pathlib import Path
import pypdfium2 as pdfium

ROOT = Path(__file__).resolve().parents[1]
D = ROOT / "raw" / "myob"
OUT = ROOT.parent / "app" / "public" / "ocr-progress.json"
titles = {m["i"]: m["title"] for m in json.loads((D / "manifest.json").read_text(encoding="utf-8"))}
pages = {}
for i in range(1, 19):
    doc = pdfium.PdfDocument(str(D / f"{i:02d}.pdf")); pages[i] = len(doc); doc.close()
start = time.time()
while True:
    done = {int(f.stem) for f in (D / "ocr_church").glob("*.json")}
    running = next((i for i in range(1, 19) if i not in done), None)
    books = [{"i": i, "title": titles[i], "pages": pages[i],
              "status": "done" if i in done else "running" if i == running else "waiting"} for i in range(1, 19)]
    OUT.write_text(json.dumps({"updated": time.strftime("%H:%M:%S"), "books": books,
                               "pages_done": sum(pages[i] for i in done), "pages_total": sum(pages.values()),
                               "nt": {"books": 27, "pages": 540, "status": "done"}}, ensure_ascii=False), encoding="utf-8")
    if running is None:
        break
    time.sleep(10)
