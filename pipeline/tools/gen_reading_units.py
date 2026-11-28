"""Generate Part 9 (reading the Psalms) of the course from real data.

    python tools/gen_reading_units.py            # needs out/mezgebe.db (run build_db.py first)

For each chosen psalm: one unit, split into lessons of up to 4 verses. Every verse is shown word by word
({{interlinear}}); the word lists and practice use the dictionary headwords of words linked to the verse that have an
Amharic meaning. Nothing is written by hand: the prose is a fixed template, the Ge'ez is the Psalter's own text.
Re-running replaces earlier generated files (header `generated: reading`) and Part 9 units after unit 111.
"""
from __future__ import annotations

import json
import sqlite3
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE))
from mezgebe.numerals import to_ethiopic  # noqa: E402

LESSONS = HERE / "lessons"
DB = HERE / "out" / "mezgebe.db"
FIRST_UNIT = 112
CHUNK = 4
# Short psalms (Ethiopic/LXX numbering, as in the Psalter data), in teaching order: well known first.
PSALMS = [1, 22, 116, 133, 132, 130, 122, 124, 126, 92, 99, 14, 125, 127, 119, 120, 121, 123, 129, 46, 66, 8, 2, 23, 150, 151]


def chunks(xs: list, n: int) -> list[list]:
    k = max(1, -(-len(xs) // n))                 # number of lessons
    size = -(-len(xs) // k)                      # even split
    return [xs[i:i + size] for i in range(0, len(xs), size)]


def main() -> None:
    conn = sqlite3.connect(DB)
    for p in LESSONS.glob("u*.md"):
        if "\ngenerated: reading\n" in p.read_text(encoding="utf-8"):
            p.unlink()
    units_path = LESSONS / "units.json"
    data = json.loads(units_path.read_text(encoding="utf-8"))
    data["units"] = [u for u in data["units"] if not (u["part"] == 9 and u["unit"] >= FIRST_UNIT)]
    n_lessons = 0
    for k, ps in enumerate(PSALMS):
        unit = FIRST_UNIT + k
        verses = conn.execute("""SELECT id, verse FROM sentences WHERE book='PSA' AND chapter=? AND kind='verse'
                                 ORDER BY verse""", (ps,)).fetchall()
        if not verses:
            raise SystemExit(f"Psalm {ps} is not in the DB")
        eth = to_ethiopic(ps)
        data["units"].append({"unit": unit, "part": 9, "title_am": f"መዝሙረ ዳዊት {eth}", "title_en": f"Psalm {ps}"})
        parts = chunks(verses, CHUNK)
        for li, part in enumerate(parts, 1):
            a, b = part[0][1], part[-1][1]
            span_am = f"ቍ. {to_ethiopic(a)}" + (f"–{to_ethiopic(b)}" if b != a else "")
            span_en = f"vv. {a}" + (f"–{b}" if b != a else "")
            ids = [sid for sid, _ in part]
            q = ",".join("?" * len(ids))
            words = [w for (w,) in conn.execute(f"""
                SELECT l.headword_gez FROM sentence_tokens t JOIN lemmas l ON l.id = t.lemma_id
                WHERE t.sentence_id IN ({q}) AND l.meaning_am IS NOT NULL AND length(l.headword_gez) >= 2
                  AND l.headword_gez NOT LIKE '% %'
                GROUP BY l.id ORDER BY MIN(t.sentence_id), MIN(t.position)""", ids)]
            words = words[:10]
            inter = "\n\n".join(f"{{{{interlinear:PSA {ps}:{v}}}}}" for _, v in part)
            simple = (f"## መዝሙረ ዳዊት {eth}፣ {span_am}\n\nእያንዳንዱን ቃል ተመልከት፤ ቃሉን ነካ አድርገህ ትርጉሙን አንብብ። "
                      f"ከዚያም ጥቅሱን ደግመህ ሙሉውን አንብብ።\n\n{inter}")
            detailed = simple
            if words:
                detailed += "\n\n## የዚህ ክፍል ቃላት\n\n{{words:" + ",".join(words) + "}}"
            simple_en = (f"## Psalm {ps}, {span_en}\n\nRead each word, tap it for its meaning, then read the whole verse again.\n\n{inter}")
            detailed_en = simple_en + ("\n\n## Words in this passage\n\n{{words:" + ",".join(words) + "}}" if words else "")
            ex = []
            if len(words) >= 3:
                ex.append({"type": "meaning", "words": words, "count": min(4, len(words))})
                ex.append({"type": "read_word", "words": words, "count": 2})
            ex.append({"type": "verse_cloze", "psalms": [ps], "count": 3})
            slug = f"u{unit:03d}-l{li}-psalm-{ps}"
            text = (f"---\nunit: {unit}\norder: {li}\nslug: {slug}\ntitle_am: መዝሙረ ዳዊት {eth}፣ {span_am}\n"
                    f"title_en: Psalm {ps}, {span_en}\nstatus: approved\ngenerated: reading\n---\n"
                    f"::: simple\n{simple}\n:::\n::: detailed\n{detailed}\n:::\n::: simple-en\n{simple_en}\n:::\n"
                    f"::: detailed-en\n{detailed_en}\n:::\n::: exercises\n{json.dumps(ex, ensure_ascii=False, indent=2)}\n:::\n")
            (LESSONS / f"{slug}.md").write_text(text, encoding="utf-8")
            n_lessons += 1
    data["units"].sort(key=lambda u: u["unit"])
    units_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(PSALMS)} reading units (units {FIRST_UNIT}–{FIRST_UNIT + len(PSALMS) - 1}), {n_lessons} lessons")


if __name__ == "__main__":
    main()
