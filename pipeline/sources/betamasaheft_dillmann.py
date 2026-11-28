"""Source D/B: Online Lexicon Linguae Aethiopicae (TraCES / Beta maṣāḥǝft), TEI-XML.

Data: https://github.com/BetaMasaheft/DillmannData (one TEI file per entry, folders 1..11, new, new1)
Licence stated in every file's <availability>: CC BY-NC-SA 4.0.

What we copy (nothing else, nothing inferred):
  headword (first <form>/<foreign xml:lang="gez">), Dillmann's POS label (raw + mapped where unambiguous),
  plurals given as <lbl expand="pluralis"> + <foreign gez>, each leaf <sense> with its Latin glosses
  (<cit type="translation"><quote>), its full Latin text, cited references (<ref cRef loc>) and the
  Ge'ez phrases quoted in it.

Usage:
    python -m sources.betamasaheft_dillmann --sample 50        # evenly spaced sample from folder 1
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import unicodedata
from pathlib import Path

from lxml import etree

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from mezgebe import records  # noqa: E402
from mezgebe.fidel import is_ethiopic  # noqa: E402
from mezgebe.fetch import Fetcher  # noqa: E402
from sources.base import Extractor  # noqa: E402

SOURCE_ID = "betamasaheft_dillmann"
REPO = "BetaMasaheft/DillmannData"
BRANCH = "main"
RAW = f"https://raw.githubusercontent.com/{REPO}/{BRANCH}/"
ARCHIVE = Path(__file__).resolve().parents[1] / "raw" / "dillmann" / "DillmannData-main.zip"
ARCHIVE_URL = f"https://api.github.com/repos/{REPO}/zipball/{BRANCH}"
API = f"https://api.github.com/repos/{REPO}/contents/"
LEMMA_URL = "https://betamasaheft.eu/Dillmann/lemma/{id}"

NS = {"t": "http://www.tei-c.org/ns/1.0"}
XML_LANG = "{http://www.w3.org/XML/1998/namespace}lang"
XML_ID = "{http://www.w3.org/XML/1998/namespace}id"

# Dillmann's <pos> labels → (our POS, detail). Built from every label pair in DillmannData (61 distinct, 2026-11-27).
# Keyed on the abbreviation with dots/spaces removed and lowercased, because `expand` is often "not found".
# Note "part." is participium (participle), NOT particle — the expand attribute says so in all 1019 uses.
POS_TABLE: dict[str, tuple[str | None, str | None]] = {
    "subst": ("noun", None), "n": ("noun", None), "nom": ("noun", None),
    "npr": ("noun", "proper"), "np": ("noun", "proper"),
    "nag": ("noun", "agent"), "nact": ("noun", "action"), "abstr": ("noun", "abstract"),
    "nperegr": ("noun", "foreign"), "peregr": ("noun", "foreign"),
    "infinnom": ("noun", "infinitive"),
    "adj": ("adj", None), "adjrel": ("adj", "relative"),
    "part": ("participle", None), "actpart": ("participle", "active"), "passpart": ("participle", "passive"),
    "v": ("verb", None), "verb": ("verb", None), "infinverb": ("verb", "infinitive"),
    "pron": ("pron", None), "pronsuff": ("pron", "suffix"),
    "adv": ("adv", None), "praep": ("prep", None), "conj": ("conj", None), "num": ("num", None),
    "particle": ("particle", None), "enclparticle": ("particle", "enclitic"), "particleneg": ("particle", "negative"),
    "rel": (None, "relative"),
}
# Verb-form labels: Dillmann gives the subjunctive / imperfect only under verbs, so they mark a verb entry,
# but only when no explicit POS label is present.
VERB_FORM_LABELS = {"subj", "impf"}
# Labels for state/voice/derivation; they say nothing about POS.
IGNORED_LABELS = {"pass", "refl", "abs", "absol", "denom", "instr", "adj?"}
XREF_RE = re.compile(r"^\s*(var\.|i\.\s*q\.|vid\.|v\.)", re.I)


def _clean_gez(s: str | None) -> str:
    s = unicodedata.normalize("NFC", s or "")
    return re.sub(r"[\s፡።]+$", "", s.strip())


def _text(el) -> str:
    return re.sub(r"\s+", " ", "".join(el.itertext())).strip()


def _own_text(sense) -> str:
    """Text of a sense without its nested child senses."""
    parts = [sense.text or ""]
    for ch in sense:
        if ch.tag != f"{{{NS['t']}}}sense":
            parts.append("".join(ch.itertext()))
        parts.append(ch.tail or "")
    return re.sub(r"\s+", " ", "".join(parts)).strip()


def _label_key(abbr: str) -> str:
    return re.sub(r"[\s.]+", "", abbr.lower())


def map_pos(labels: list[str]) -> dict:
    """labels: POS abbreviations in document order. First explicit label wins; the rest are kept as pos_also."""
    found: list[tuple[str | None, str | None]] = []
    verb_form = False
    unknown = []
    for lab in labels:
        k = _label_key(lab)
        if k in POS_TABLE:
            found.append(POS_TABLE[k])
        elif k in VERB_FORM_LABELS:
            verb_form = True
        elif k not in IGNORED_LABELS:
            unknown.append(lab)
    pos, detail = next(((p, d) for p, d in found if p), (None, None))
    if detail is None:
        detail = next((d for p, d in found if d and p is None), None)
    basis = "label" if pos else None
    if pos is None and verb_form:
        pos, basis = "verb", "verb-form label (Subj./Impf.)"
    also = sorted({p for p, _ in found if p and p != pos})
    return {"pos": pos, "pos_detail": detail, "pos_also": also or None, "pos_basis": basis,
            "pos_unknown_labels": unknown or None}


SENSE = f"{{{NS['t']}}}sense"
# Comments and processing instructions are editorial notes, not lexicon content. No network, no entities.
_PARSER = etree.XMLParser(remove_comments=True, remove_pis=True, resolve_entities=False, no_network=True)


def _own_iter(sense):
    """Descendants of a sense, skipping nested <sense> subtrees."""
    for ch in sense:
        if ch.tag == SENSE:
            continue
        yield ch
        yield from (d for d in _own_iter(ch))


def _own_glosses(s) -> list[str]:
    return [g for g in (_text(q) for q in s.findall("t:cit[@type='translation']/t:quote", NS)) if g]


def _walk_senses(sense, path: str = "") -> list[tuple[str, object]]:
    """Every leaf, plus every parent sense with its own glosses or citations, in document order."""
    kids = sense.findall("t:sense", NS)
    out = []
    own_refs = any(e.tag == f"{{{NS['t']}}}ref" and e.get("cRef") for e in _own_iter(sense))
    if not kids or _own_glosses(sense) or own_refs:
        out.append((path, sense))
    for k in kids:
        n = k.get("n") or ""
        out += _walk_senses(k, f"{path}.{n}" if path else n)
    return out


def _sense_record(path: str, s) -> dict:
    glosses = _own_glosses(s)
    own = list(_own_iter(s))
    cites = [re.sub(r"\s+", " ", f"{r.get('cRef', '').strip()} {r.get('loc', '').strip()}").strip()
             for r in own if r.tag == f"{{{NS['t']}}}ref" and r.get("cRef")]
    phrases = [_clean_gez(f.text) for f in own
               if f.tag == f"{{{NS['t']}}}foreign" and f.get(XML_LANG) == "gez" and f.text]
    return {
        "n": path or None,
        "definition_la": "; ".join(dict.fromkeys(glosses)) or None,
        "note_la": _own_text(s) or None,
        "citations": cites,
        "phrases_gez": [p for p in phrases if p],
        "register": None,
    }


def parse_entry(xml: bytes, file_ref: str = "") -> dict | None:
    """One TEI file → one entry record (or None if it has no Ge'ez headword)."""
    root = etree.fromstring(xml, _PARSER)
    entry = root.find(".//t:entry", NS)
    if entry is None:
        return None
    hw_el = entry.find("t:form/t:foreign", NS)
    headword = _clean_gez(hw_el.text if hw_el is not None else "")
    if not headword:
        return None

    licence = root.find(".//t:availability/t:licence", NS)
    raw_pos, pos_abbrs = [], []
    for p in entry.findall(".//t:gramGrp/t:pos", NS):
        raw_pos += [x for x in (p.get("expand"), _text(p)) if x and x != "not found"]
        if _text(p):
            pos_abbrs.append(_text(p))
    pos_info = map_pos(pos_abbrs)
    # Dillmann's verb-stem labels (<subc>): Roman = stem (I basic, II causative አ-, III ተ-, IV አስተ-),
    # Arabic = conjugation type (1 = ቀተለ, 2 = ቀደሰ, 3 = ባረከ). Kept exactly as printed, in Dillmann's order.
    stems = []
    for sc in entry.iter(f"{{{NS['t']}}}subc"):
        lab = re.sub(r"\s+", "", _text(sc))
        if re.fullmatch(r"(I|II|III|IV),[123]", lab) and lab not in stems:
            stems.append(lab)
    if stems and pos_info["pos"] != "verb":
        # a verb-stem label (I,1 …) is decisive: the entry is a verb; other labels describe uses of it
        also = sorted(set((pos_info.get("pos_also") or []) + ([pos_info["pos"]] if pos_info["pos"] else [])) - {"verb"})
        pos_info = {**pos_info, "pos": "verb", "pos_also": also or None, "pos_basis": "stem label (subc)"}

    forms = []
    for lbl in entry.findall(".//t:lbl", NS):
        if (lbl.get("expand") or "").lower().startswith("plural"):
            nxt = lbl.getnext()
            if nxt is not None and nxt.tag == f"{{{NS['t']}}}foreign" and nxt.get(XML_LANG) == "gez":
                pl = _clean_gez(nxt.text)
                if pl and pl not in {f["form_gez"] for f in forms}:
                    forms.append({"form_gez": pl, "number": "plural"})

    senses = []
    for top in entry.findall("t:sense", NS):
        for path, leaf in _walk_senses(top):
            senses.append({**_sense_record(path, leaf), "source": (top.get("source") or "").lstrip("#") or None})

    # Untagged meanings: Dillmann often writes the Latin as plain text ("Caesar."). Use the sense's own
    # text, minus the POS label, as its gloss when there is no tagged <quote>.
    pos_labels = sorted({p.strip() for p in raw_pos}, key=len, reverse=True)
    for s in senses:
        if not s["definition_la"] and s["note_la"]:
            t = s["note_la"]
            for lbl in pos_labels:
                t = t.replace(lbl, "")
            t = t.strip(" ,;.")
            s["definition_la"] = s["note_la"].strip() if t else None
            s["gloss_untagged"] = bool(t)

    first_note = next((s["note_la"] for s in senses if s["note_la"]), "") or ""
    xref = None
    if XREF_RE.match(first_note.lstrip("„\" ").lstrip()) or re.search(r"\b(i\.\s*q\.|var\. pro)", first_note):
        xref = next((p for s in senses for p in s["phrases_gez"]), None)

    # Confidence: structured, edited data → high, unless something looks off and needs a human look.
    issues = []
    if not all(is_ethiopic(c) or c in " -" for c in headword):
        issues.append("headword has non-Ethiopic characters")
    if not any(s["definition_la"] for s in senses):
        issues.append("no meaning text at all")
    form = entry.find("t:form", NS)
    is_root = form is not None and form.find("t:rs[@type='root']", NS) is not None
    seg = form.find("t:seg[@type='hom']", NS) if form is not None else None
    genders = set()
    for g in entry.iter(f"{{{NS['t']}}}gen"):
        k = _label_key(_text(g))
        if k in ("m", "masc"):
            genders.add("m")
        elif k in ("f", "fem"):
            genders.add("f")

    eid = entry.get(XML_ID) or file_ref
    n = entry.get("n")
    return {
        "headword_gez": headword,
        "verb_type": " ".join(stems) or None,   # e.g. "I,1 II,1 III,1" (see SCHEMA.md)
        "is_root": is_root,           # <form><rs type="root"/>: Dillmann's root heading
        "root": None,                 # filled by assign_roots() over the full lexicon order
        "root_ref": None,
        "homograph": (_text(seg) or None) if seg is not None else ("hom" if entry.get("type") == "hom" else None),
        "gender": ",".join(sorted(genders)) or None,   # "f", "m" or "f,m" (both attested)
        **pos_info,
        "pos_raw": sorted(set(raw_pos)) or None,
        "xref_gez": xref,             # "i.q. X" / "var. pro X": the entry Dillmann points to
        "meaning_am": None,
        "meaning_en": None,
        "senses": senses,
        "forms": forms,
        "confidence": 0.6 if issues else 0.95,
        "issues": issues or None,
        "ref": eid,
        "lexicon_n": int(n) if n and n.isdigit() else None,
        "url": LEMMA_URL.format(id=eid),
        "licence_stated": re.sub(r"\s+", " ", _text(licence)) if licence is not None else None,
    }


def assign_roots(entries: list[dict]) -> dict:
    """Dillmann prints each root heading followed by its derivatives. In lexicon order (entry @n), every entry
    belongs to the nearest preceding root heading. Only valid over the COMPLETE lexicon, never a sample."""
    ordered = sorted((e for e in entries if e.get("lexicon_n") is not None), key=lambda e: e["lexicon_n"])
    current = None
    stats = {"roots": 0, "members": 0, "before_first_root": 0, "no_order": len(entries) - len(ordered)}
    for e in ordered:
        if e["is_root"]:
            current = e
            stats["roots"] += 1
        if current is None:
            stats["before_first_root"] += 1
            continue
        e["root"], e["root_ref"] = current["headword_gez"], current["ref"]
        if e is not current:
            stats["members"] += 1
    return stats


class DillmannExtractor(Extractor):
    source_id = SOURCE_ID

    def __init__(self, sample: int | None = None, folder: str = "1", fetcher: Fetcher | None = None,
                 archive: Path | None = None):
        super().__init__(fetcher)
        self.sample, self.folder, self.archive = sample, folder, archive

    def extract_archive(self) -> records.SourceFile:
        """All entries from the repo zip (one download instead of ~14k requests). XML is parsed in memory only."""
        import zipfile
        entries, seen, skipped, dupes, failed = [], {}, 0, 0, []
        with zipfile.ZipFile(self.archive) as z:
            names = sorted(n for n in z.namelist()
                           if n.endswith(".xml") and "/" in n and n.split("/")[1] not in ("schema",)
                           and n.count("/") >= 2)
            for i, n in enumerate(names, 1):
                path = "/".join(n.split("/")[1:])
                try:
                    rec = parse_entry(z.read(n), path)
                except Exception as e:
                    failed.append(f"{path}: {e}")
                    continue
                if rec is None:
                    skipped += 1
                    continue
                rec["file"] = path
                if rec["ref"] in seen:  # same entry id in two folders: keep the first, note the other
                    dupes += 1
                    entries[seen[rec["ref"]]].setdefault("dup_files", []).append(path)
                    continue
                seen[rec["ref"]] = len(entries)
                entries.append(rec)
                if i % 2000 == 0:
                    print(f"  {i}/{len(names)}", flush=True)
        print(f"files={len(names)} entries={len(entries)} skipped={skipped} duplicate_ids={dupes} failed={len(failed)}")
        print("root families:", assign_roots(entries))
        for f in failed[:20]:
            print("  FAILED", f, file=sys.stderr)
        return records.SourceFile(SOURCE_ID, None, entries, [])

    def list_files(self) -> list[str]:
        listing = json.loads(self.fetcher.get_text(API + self.folder))
        names = sorted(x["name"] for x in listing if x["name"].endswith(".xml"))
        if self.sample:
            step = max(1, len(names) // self.sample)
            names = names[::step][: self.sample]
        return [f"{self.folder}/{n}" for n in names]

    def fetch_file(self, path: str) -> bytes:
        try:
            return self.fetcher.get(RAW + path)
        except Exception as e:  # raw host unreachable → GitHub API raw mode (rate-limited, 60/h unauthenticated)
            print(f"  raw failed for {path} ({type(e).__name__}); trying API", file=sys.stderr)
            return self.fetcher.get(API + path, headers={"Accept": "application/vnd.github.raw"})

    def extract(self) -> records.SourceFile:
        if self.archive:
            return self.extract_archive()
        entries, skipped, failed = [], 0, []
        files = self.list_files()
        for i, path in enumerate(files, 1):
            try:
                rec = parse_entry(self.fetch_file(path), path)
            except Exception as e:
                failed.append(f"{path}: {e}")
                continue
            if rec is None:
                skipped += 1
            else:
                entries.append(rec)
            print(f"  [{i}/{len(files)}] {path} -> {rec['headword_gez'] if rec else 'skipped'}", flush=True)
        print(f"entries={len(entries)} skipped={skipped} failed={len(failed)}")
        for f in failed:
            print("  FAILED", f, file=sys.stderr)
        return records.SourceFile(SOURCE_ID, None, entries, [])


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("--sample", type=int, default=50)
    ap.add_argument("--folder", default="1")
    ap.add_argument("--all", action="store_true",
                    help=f"read every entry from {ARCHIVE.name} (download it from {ARCHIVE_URL})")
    a = ap.parse_args()
    if a.all and not ARCHIVE.exists():
        raise SystemExit(f"missing {ARCHIVE}. Download {ARCHIVE_URL} there first (one request).")
    path = DillmannExtractor(a.sample, a.folder, archive=ARCHIVE if a.all else None).run()
    print("wrote", path)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
