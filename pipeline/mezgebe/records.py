"""Normalized JSON record format written by every source extractor to pipeline/out/<source>.json.

{
  "source_id": "betamasaheft_dillmann",
  "fetched_at": "2026-11-27T12:00:00Z",
  "entries": [
    {
      "headword_gez": "...", "root": "...", "pos": "verb|noun|adj|participle|adv|prep|conj|pron|num|interj|particle",
      "verb_type": null, "gender": null, "number": null,
      "meaning_am": null, "meaning_en": null, "kid_meaning_am": null,
      "senses": [{"definition_am": "...", "definition_en": "...", "register": "church|literary|everyday"}],
      "forms": [{"form_gez": "...", "tense": "...", "person": "...", "number": "...", "gender": "...", "suffix": null}],
      "confidence": 0.0-1.0,          # 1.0 for structured sources, OCR score otherwise
      "ref": "page 123 / URL / lemma id"  # where in the source this came from
    }
  ],
  "sentences": [
    {"text_gez": "...", "text_am": "...", "text_en": null, "book": "PSA", "chapter": 23, "verse": 1,
     "level": null, "confidence": 1.0, "ref": "..."}
  ]
}

Nothing here is ever generated; extractors copy what the source says.
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

POS_VALUES = {"verb", "noun", "adj", "participle", "adv", "prep", "conj", "pron", "num", "interj", "particle", None}
REGISTERS = {"church", "literary", "everyday", None}


class RecordError(ValueError):
    pass


@dataclass
class SourceFile:
    source_id: str
    fetched_at: str | None
    entries: list[dict] = field(default_factory=list)
    sentences: list[dict] = field(default_factory=list)
    # translations of verses held by another source: {"lang", "text", "targets": [{"scheme","book","chapter",
    # "verse"}], "own_ref": {...}, "ref", "confidence", "issues"}; resolved through sentence_refs at build time
    translations: list[dict] = field(default_factory=list)


def _check_entry(e: dict, i: int) -> list[str]:
    errs = []
    if not (e.get("headword_gez") or "").strip():
        errs.append(f"entry {i}: missing headword_gez")
    if e.get("pos") not in POS_VALUES:
        errs.append(f"entry {i}: bad pos {e.get('pos')!r}")
    c = e.get("confidence", 1.0)
    if not isinstance(c, (int, float)) or not 0 <= c <= 1:
        errs.append(f"entry {i}: confidence must be 0..1")
    for s in e.get("senses", []):
        if s.get("register") not in REGISTERS:
            errs.append(f"entry {i}: bad register {s.get('register')!r}")
    # A plain word list (e.g. Hiyaw-Lisan) gives headwords and grammar labels only; it must say so explicitly.
    if not (e.get("meaning_am") or e.get("meaning_en") or e.get("senses") or e.get("wordlist")):
        errs.append(f"entry {i}: no meaning or senses")
    return errs


def _check_sentence(s: dict, i: int) -> list[str]:
    errs = []
    if not (s.get("text_gez") or "").strip():
        errs.append(f"sentence {i}: missing text_gez")
    # Translations are optional: a Ge'ez-only verse is still a real example sentence, and its Amharic
    # may come from a different source paired later by book/chapter/verse. But it then needs a reference.
    if not (s.get("text_am") or s.get("text_en")) and not (s.get("book") and s.get("chapter") is not None):
        errs.append(f"sentence {i}: no translation and no book/chapter reference")
    return errs


def load(path: Path) -> SourceFile:
    data = json.loads(path.read_text(encoding="utf-8"))
    if "source_id" not in data:
        raise RecordError(f"{path.name}: missing source_id")
    sf = SourceFile(data["source_id"], data.get("fetched_at"), data.get("entries", []), data.get("sentences", []),
                    data.get("translations", []))
    errs = [m for i, e in enumerate(sf.entries) for m in _check_entry(e, i)]
    errs += [m for i, s in enumerate(sf.sentences) for m in _check_sentence(s, i)]
    for i, t in enumerate(sf.translations):
        if not (t.get("text") or "").strip() or t.get("lang") not in ("am", "en"):
            errs.append(f"translation {i}: needs text and lang am/en")
    if errs:
        raise RecordError(f"{path.name}: " + "; ".join(errs[:10]) + (" ..." if len(errs) > 10 else ""))
    return sf


def save(sf: SourceFile, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(sf.__dict__, ensure_ascii=False, indent=1), encoding="utf-8")
