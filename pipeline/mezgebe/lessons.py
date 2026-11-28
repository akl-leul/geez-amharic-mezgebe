"""Course lessons: pipeline/lessons/uNN-*.md → grammar_lessons rows.

File format (Markdown with a small header and fenced blocks):

    ---
    unit: 1
    order: 1
    slug: u01-l1-letters
    title_am: …
    title_en: …
    status: draft            # draft until a teacher approves; the app shows a "draft" mark
    ---
    ::: simple               # ቀላል (children)
    …Markdown…
    :::
    ::: detailed             # ዝርዝር (high school)
    …
    :::
    ::: simple-en / detailed-en   (optional English versions)
    ::: exercises            # JSON list; the app builds each exercise from real data
    [ {"type": "read_word", "words": ["ብእሲ", "ማይ"]} ]
    :::

Inside the Markdown, Ge'ez is never glossed by hand:
    [[ብእሲ]]                 a dictionary word: the app shows its Amharic meaning from the DB
    {{fidel:ሀ}}              the 7(+1) orders of a letter row
    {{conj:ቀተለ:perfect}}    a conjugation column from the grammar engine
    {{nouns:ንጉሥ}}           a noun with its pronoun suffixes
    {{analyze:ወበቤቱ}}        the grammar engine splits a word (clitics, root, ending)
    {{verse:PSA 45:5}}       a real verse (Ge'ez + its Amharic when available)
    {{interlinear:PSA 1:1}}  a real verse word by word
    {{forms:ቆመ,ወለደ}}        Kidane Wold Kifle's attested ቀዳማይ / ካልዓይ / ሣልሳይ
    {{words:ቤት,ማይ}}         vocabulary table (meanings from the dictionary)
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path

LESSON_DIR = Path(__file__).resolve().parents[1] / "lessons"
WORD_REF = re.compile(r"\[\[([^\]|]+)(?:\|[^\]]*)?\]\]")
DIRECTIVE = re.compile(r"\{\{(\w+):([^}]*)\}\}")
BLOCK = re.compile(r"^:::\s*([\w-]+)\s*\n(.*?)^:::\s*$", re.S | re.M)
EXERCISE_TYPES = {"fidel_order", "read_word", "meaning", "match_pairs", "conjugate", "noun_suffix", "number", "plural",
                  "attested", "verse_cloze", "root_family"}


class LessonError(ValueError):
    pass


@dataclass
class Lesson:
    unit: int
    order: int
    slug: str
    title_am: str
    title_en: str
    status: str
    blocks: dict[str, str] = field(default_factory=dict)
    exercises: list[dict] = field(default_factory=list)
    path: str = ""

    def word_refs(self) -> set[str]:
        refs = set()
        for text in self.blocks.values():
            refs.update(m.group(1).strip() for m in WORD_REF.finditer(text))
            for m in DIRECTIVE.finditer(text):
                if m.group(1) == "words":
                    refs.update(w.strip() for w in m.group(2).split(",") if w.strip())
        for ex in self.exercises:
            refs.update(ex.get("words", []))
        return refs

    def attested_refs(self) -> set[str]:
        """Verbs whose Kidane Wold Kifle forms the lesson shows ({{forms:…}}, "attested" exercises)."""
        out = set()
        for text in self.blocks.values():
            for m in DIRECTIVE.finditer(text):
                if m.group(1) == "forms":
                    out.update(w.strip() for w in m.group(2).split(",") if w.strip())
        for ex in self.exercises:
            if ex.get("type") == "attested":
                out.update(ex.get("words", []))
        return out

    def verse_refs(self) -> set[tuple[str, int, int]]:
        out = set()
        for text in self.blocks.values():
            for m in DIRECTIVE.finditer(text):
                if m.group(1) in ("verse", "interlinear"):
                    r = re.match(r"^(\w+)\s+(\d+):(\d+)$", m.group(2).strip())
                    if r:
                        out.add((r.group(1), int(r.group(2)), int(r.group(3))))
        return out

    def verb_refs(self) -> set[str]:
        out = set()
        for text in self.blocks.values():
            out.update(m.group(2).split(":")[0].strip() for m in DIRECTIVE.finditer(text) if m.group(1) == "conj")
        out.update(ex["verb"] for ex in self.exercises if ex.get("type") == "conjugate")
        return out


def parse(path: Path) -> Lesson:
    text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
    m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    if not m:
        raise LessonError(f"{path.name}: missing --- header")
    head: dict[str, str] = {}
    for line in m.group(1).splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            head[k.strip()] = v.split("#")[0].strip()
    for k in ("unit", "order", "slug", "title_am", "title_en"):
        if not head.get(k):
            raise LessonError(f"{path.name}: header needs {k}")
    blocks = {b.group(1): b.group(2).strip() for b in BLOCK.finditer(text[m.end():])}
    for k in ("simple", "detailed"):
        if k not in blocks:
            raise LessonError(f"{path.name}: needs a ::: {k} block")
    exercises = json.loads(blocks.pop("exercises", "[]"))
    for ex in exercises:
        if ex.get("type") not in EXERCISE_TYPES:
            raise LessonError(f"{path.name}: unknown exercise type {ex.get('type')!r}")
    return Lesson(int(head["unit"]), int(head["order"]), head["slug"], head["title_am"], head["title_en"],
                  head.get("status", "draft"), blocks, exercises, path.name)


def load_units(directory: Path = LESSON_DIR) -> tuple[list[dict], list[dict]]:
    """Parts and units from lessons/units.json (the course outline)."""
    data = json.loads((directory / "units.json").read_text(encoding="utf-8"))
    parts, units = data["parts"], sorted(data["units"], key=lambda u: u["unit"])
    nums = [u["unit"] for u in units]
    if len(set(nums)) != len(nums):
        raise LessonError("units.json: duplicate unit numbers")
    known = {p["part"] for p in parts}
    bad = [u["unit"] for u in units if u["part"] not in known]
    if bad:
        raise LessonError(f"units.json: units with an unknown part: {bad}")
    return parts, units


def load_all(directory: Path = LESSON_DIR) -> list[Lesson]:
    lessons = [parse(p) for p in sorted(directory.glob("u*.md"))]
    slugs = [l.slug for l in lessons]
    dup = {s for s in slugs if slugs.count(s) > 1}
    if dup:
        raise LessonError(f"duplicate lesson slugs: {sorted(dup)}")
    return sorted(lessons, key=lambda l: (l.unit, l.order))
