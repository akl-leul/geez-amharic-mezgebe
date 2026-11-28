"""Write several course lessons from one batch file.

    python tools/lesson_batch.py batch.txt

Batch format: each lesson starts with a line
    @@@ <unit> <order> <slug-name> | <title_am> | <title_en>
followed by its ::: blocks (simple, detailed, optional -en versions, exercises), exactly as in a lesson file.
Lessons are written to lessons/u<unit:03>-l<order>-<slug-name>.md with status: draft. Existing files with the
same slug are replaced; nothing else is touched.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
HEAD = re.compile(r"^@@@\s+(\d+)\s+(\d+)\s+([\w-]+)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*$", re.M)


def main(path: str) -> None:
    text = Path(path).read_text(encoding="utf-8").replace("\r\n", "\n")
    heads = list(HEAD.finditer(text))
    if not heads:
        raise SystemExit("no @@@ lesson headers found")
    for i, h in enumerate(heads):
        body = text[h.end():heads[i + 1].start() if i + 1 < len(heads) else len(text)].strip("\n")
        unit, order, name, t_am, t_en = int(h[1]), int(h[2]), h[3], h[4], h[5]
        slug = f"u{unit:03d}-l{order}-{name}"
        out = HERE / "lessons" / f"{slug}.md"
        out.write_text(f"---\nunit: {unit}\norder: {order}\nslug: {slug}\ntitle_am: {t_am}\ntitle_en: {t_en}\n"
                       f"status: draft\n---\n{body}\n", encoding="utf-8")
        print("wrote", out.name)


if __name__ == "__main__":
    main(sys.argv[1])
