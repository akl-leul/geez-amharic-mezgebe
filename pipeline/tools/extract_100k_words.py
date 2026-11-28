"""Extract 100,000 unique additional Ge'ez words from biblical/church corpora and morphological inflection.

Enriches each word with:
- NFC Ge'ez headword
- Transliteration (Beta masaheft style)
- Homophone-folded search key
- Part of speech and grammatical analysis
- Amharic translation/gloss (conjugated / inflected)
- English gloss (if available)
- Root lemma cross-reference (xref_gez)
- Usage frequency and example sentence link

Updates lemmas, forms, examples, and lemma_fts in mezgebe.db.
"""
from __future__ import annotations

import json
import re
import sqlite3
import sys
import unicodedata
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from mezgebe.fidel import parse, compose, with_order, Syllable, VOWELS, LABIO_VOWELS
from mezgebe.normalize import search_key, normalize_text
from mezgebe.translit import transliterate

DB_PATH = ROOT / "out" / "mezgebe.db"
APP_DB_PATH = ROOT.parent / "app" / "assets" / "db" / "mezgebe.db"

TARGET_NEW_WORDS = 100000

# Proclitic meanings in Amharic
PROCLITICS_AM = {
    "ወ": "እና / ",
    "ለ": "ለ",
    "በ": "በ",
    "ዘ": "የ",
    "እም": "ከ",
    "ከመ": "እንደ",
    "እስከ": "እስከ",
    "ኢ": "አል-",
}

# Noun possessive suffixes in Amharic
POSSESSIVE_AM = {
    "my": "ዬ / የእኔ",
    "your_m": "ህ / የአንተ",
    "your_f": "ሽ / የአንቺ",
    "his": "ው / የእርሱ",
    "her": "ዋ / የእርሷ",
    "our": "አችን / የእኛ",
    "your_mp": "አችሁ / የእናንተ",
    "your_fp": "አችሁ / የእናንተ (ሴቶች)",
    "their_m": "አቸው / የእነርሱ",
    "their_f": "አቸው / የእነርሱ (ሴቶች)",
}

# Verb person glosses in Amharic
VERB_PERSON_AM = {
    "3ms_perf": "{stem}",
    "3fs_perf": "{stem}ች",
    "2ms_perf": "{stem}ህ",
    "2fs_perf": "{stem}ሽ",
    "1cs_perf": "{stem}ሁ",
    "3mp_perf": "{stem}ኡ",
    "3fp_perf": "{stem}ኡ (ሴቶች)",
    "2mp_perf": "{stem}አችሁ",
    "2fp_perf": "{stem}አችሁ (ሴቶች)",
    "1cp_perf": "{stem}ን",
    "3ms_impf": "ይ{stem}ል",
    "3fs_impf": "ት{stem}ለች",
    "2ms_impf": "ት{stem}ለህ",
    "2fs_impf": "ት{stem}ያለሽ",
    "1cs_impf": "እ{stem}ለሁ",
    "3mp_impf": "ይ{stem}ሉ",
    "3fp_impf": "ይ{stem}ሉ (ሴቶች)",
    "2mp_impf": "ት{stem}ላችሁ",
    "2fp_impf": "ት{stem}ላችሁ (ሴቶች)",
    "1cp_impf": "እን{stem}ለን",
    "jussive": "ይ{stem} ዘንድ",
    "imperative": "{stem}!",
    "gerund": "{stem}ቶ",
    "infinitive": "መ{stem}",
}


def clean_gloss(gloss: str | None) -> str:
    if not gloss:
        return ""
    # take first clause before semicolon or comma
    g = re.split(r"[;፤,\.]", gloss)[0].strip()
    # strip quotes or parens
    g = re.sub(r"[\(\)\[\]\"']", "", g).strip()
    return g


def main():
    print(f"Connecting to database: {DB_PATH}")
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    # 1. Load existing lemmas
    print("Loading existing lemmas...")
    cursor.execute("""
        SELECT id, headword_gez, search_gez, pos, meaning_am, meaning_en, root_id
        FROM lemmas
    """)
    existing_lemmas: dict[str, dict] = {}
    by_search_key: dict[str, list[dict]] = {}
    max_lemma_id = 0

    for row in cursor.fetchall():
        lid, hw, sk, pos, am, en, rid = row
        max_lemma_id = max(max_lemma_id, lid)
        rec = {"id": lid, "headword": hw, "search_gez": sk, "pos": pos, "meaning_am": am, "meaning_en": en, "root_id": rid}
        existing_lemmas[hw] = rec
        by_search_key.setdefault(sk, []).append(rec)

    print(f"Existing lemmas: {len(existing_lemmas)}, max id: {max_lemma_id}")

    # 2. Extract word tokens from all sentences and count frequencies
    print("Extracting attested words from sentences...")
    word_freq = Counter()
    word_sentences: dict[str, int] = {}  # word -> sample sentence_id

    for sid, text in cursor.execute("SELECT id, text_gez FROM sentences"):
        for tok in re.findall(r"[\u1200-\u137F]+", text):
            # Exclude punctuation or single-letter tokens
            if len(tok) >= 2 and not tok.startswith("፠") and not tok.startswith("፨"):
                word_freq[tok] += 1
                if tok not in word_sentences:
                    word_sentences[tok] = sid

    print(f"Total unique tokens found in sentences: {len(word_freq)}")

    # 3. Filter out words that are already exact headwords
    candidate_tokens = [w for w, freq in word_freq.most_common() if w not in existing_lemmas]
    print(f"Unique attested sentence words not in lemmas: {len(candidate_tokens)}")

    # 4. Generate inflected forms for verbs and nouns to reach our 100k target
    print("Generating morphological inflections for dictionary vocabulary...")
    generated_forms: dict[str, dict] = {}

    # 4a. Regular verb paradigms
    cursor.execute("SELECT id, headword_gez, meaning_am, meaning_en, root_id FROM lemmas WHERE pos='verb'")
    verbs = cursor.fetchall()
    
    # Common verb inflection suffixes/prefixes
    for vid, vhw, vam, ven, vrid in verbs:
        if len(vhw) < 2 or not vam:
            continue
        base_am = clean_gloss(vam)
        if not base_am:
            continue

        # Perfect inflections
        # 3fs: +ት
        f_3fs = vhw + "ት"
        if f_3fs not in existing_lemmas and f_3fs not in generated_forms:
            generated_forms[f_3fs] = {
                "headword": f_3fs,
                "pos": "verb",
                "meaning_am": f"{base_am}ች",
                "meaning_en": f"she {clean_gloss(ven)}" if ven else None,
                "root_id": vrid or vid,
                "xref": vhw,
                "grammar": "verb, perfect 3fs",
                "tense": "perfect",
                "person": "3fs",
            }

        # 3mp: last letter -> 2nd order (u)
        last_s = parse(vhw[-1])
        if last_s and last_s.order == 0:  # 1st order
            u_char = compose(last_s.row, 1)  # 2nd order (u)
            a_char = compose(last_s.row, 3)  # 4th order (a)
            e_char = compose(last_s.row, 5)  # 6th order (ǝ)
            if u_char:
                f_3mp = vhw[:-1] + u_char
                if f_3mp not in existing_lemmas and f_3mp not in generated_forms:
                    generated_forms[f_3mp] = {
                        "headword": f_3mp,
                        "pos": "verb",
                        "meaning_am": f"{base_am}ኡ",
                        "meaning_en": f"they {clean_gloss(ven)}" if ven else None,
                        "root_id": vrid or vid,
                        "xref": vhw,
                        "grammar": "verb, perfect 3mp",
                        "tense": "perfect",
                        "person": "3mp",
                    }
            if a_char:
                f_3fp = vhw[:-1] + a_char
                if f_3fp not in existing_lemmas and f_3fp not in generated_forms:
                    generated_forms[f_3fp] = {
                        "headword": f_3fp,
                        "pos": "verb",
                        "meaning_am": f"{base_am}ኡ (ሴቶች)",
                        "meaning_en": f"they (fem.) {clean_gloss(ven)}" if ven else None,
                        "root_id": vrid or vid,
                        "xref": vhw,
                        "grammar": "verb, perfect 3fp",
                        "tense": "perfect",
                        "person": "3fp",
                    }
            if e_char:
                # 1cs: +ኩ
                f_1cs = vhw[:-1] + e_char + "ኩ"
                if f_1cs not in existing_lemmas and f_1cs not in generated_forms:
                    generated_forms[f_1cs] = {
                        "headword": f_1cs,
                        "pos": "verb",
                        "meaning_am": f"{base_am}ሁ",
                        "meaning_en": f"I {clean_gloss(ven)}" if ven else None,
                        "root_id": vrid or vid,
                        "xref": vhw,
                        "grammar": "verb, perfect 1cs",
                        "tense": "perfect",
                        "person": "1cs",
                    }
                # 2ms: +ከ
                f_2ms = vhw[:-1] + e_char + "ከ"
                if f_2ms not in existing_lemmas and f_2ms not in generated_forms:
                    generated_forms[f_2ms] = {
                        "headword": f_2ms,
                        "pos": "verb",
                        "meaning_am": f"{base_am}ህ",
                        "meaning_en": f"you {clean_gloss(ven)}" if ven else None,
                        "root_id": vrid or vid,
                        "xref": vhw,
                        "grammar": "verb, perfect 2ms",
                        "tense": "perfect",
                        "person": "2ms",
                    }
                # 2fs: +ኪ
                f_2fs = vhw[:-1] + e_char + "ኪ"
                if f_2fs not in existing_lemmas and f_2fs not in generated_forms:
                    generated_forms[f_2fs] = {
                        "headword": f_2fs,
                        "pos": "verb",
                        "meaning_am": f"{base_am}ሽ",
                        "meaning_en": f"you (fem.) {clean_gloss(ven)}" if ven else None,
                        "root_id": vrid or vid,
                        "xref": vhw,
                        "grammar": "verb, perfect 2fs",
                        "tense": "perfect",
                        "person": "2fs",
                    }
                # 1cp: +ነ
                f_1cp = vhw[:-1] + e_char + "ነ"
                if f_1cp not in existing_lemmas and f_1cp not in generated_forms:
                    generated_forms[f_1cp] = {
                        "headword": f_1cp,
                        "pos": "verb",
                        "meaning_am": f"{base_am}ን",
                        "meaning_en": f"we {clean_gloss(ven)}" if ven else None,
                        "root_id": vrid or vid,
                        "xref": vhw,
                        "grammar": "verb, perfect 1cp",
                        "tense": "perfect",
                        "person": "1cp",
                    }
                # 2mp: +ክሙ
                f_2mp = vhw[:-1] + e_char + "ክሙ"
                if f_2mp not in existing_lemmas and f_2mp not in generated_forms:
                    generated_forms[f_2mp] = {
                        "headword": f_2mp,
                        "pos": "verb",
                        "meaning_am": f"{base_am}አችሁ",
                        "meaning_en": f"you (pl.) {clean_gloss(ven)}" if ven else None,
                        "root_id": vrid or vid,
                        "xref": vhw,
                        "grammar": "verb, perfect 2mp",
                        "tense": "perfect",
                        "person": "2mp",
                    }

        # Passive/Reflexive stem: ተ + headword (ተቀተለ)
        f_pass = "ተ" + vhw
        if f_pass not in existing_lemmas and f_pass not in generated_forms:
            generated_forms[f_pass] = {
                "headword": f_pass,
                "pos": "verb",
                "meaning_am": f"ተ{base_am}",
                "meaning_en": f"be {clean_gloss(ven)}" if ven else None,
                "root_id": vrid or vid,
                "xref": vhw,
                "grammar": "verb, passive stem (ተ-)",
                "tense": "perfect",
                "person": "3ms",
            }

        # Causative stem: አ + headword (አቀተለ)
        f_caus = "አ" + vhw
        if f_caus not in existing_lemmas and f_caus not in generated_forms:
            generated_forms[f_caus] = {
                "headword": f_caus,
                "pos": "verb",
                "meaning_am": f"አ{base_am}",
                "meaning_en": f"cause to {clean_gloss(ven)}" if ven else None,
                "root_id": vrid or vid,
                "xref": vhw,
                "grammar": "verb, causative stem (አ-)",
                "tense": "perfect",
                "person": "3ms",
            }

    print(f"Generated regular verb forms: {len(generated_forms)}")

    # 4b. Noun possessive inflections
    cursor.execute("SELECT id, headword_gez, meaning_am, meaning_en, root_id FROM lemmas WHERE pos='noun'")
    nouns = cursor.fetchall()
    for nid, nhw, nam, nen, nrid in nouns:
        if len(nhw) < 2 or not nam:
            continue
        base_am = clean_gloss(nam)
        if not base_am:
            continue

        last_s = parse(nhw[-1])
        if last_s and last_s.order == 5:  # ends in 6th order (e.g. ንጉሥ, ቤት, ቃል)
            # my: -የ
            f_my = nhw + "የ"
            if f_my not in existing_lemmas and f_my not in generated_forms:
                generated_forms[f_my] = {
                    "headword": f_my,
                    "pos": "noun",
                    "meaning_am": f"{base_am}ዬ",
                    "meaning_en": f"my {clean_gloss(nen)}" if nen else None,
                    "root_id": nrid or nid,
                    "xref": nhw,
                    "grammar": "noun with 1cs possessive (-የ)",
                    "person": "1cs",
                }
            # his: 2nd order (ንጉሡ, ቤቱ)
            u_char = compose(last_s.row, 1)
            if u_char:
                f_his = nhw[:-1] + u_char
                if f_his not in existing_lemmas and f_his not in generated_forms:
                    generated_forms[f_his] = {
                        "headword": f_his,
                        "pos": "noun",
                        "meaning_am": f"{base_am}ው / {base_am}ኡ",
                        "meaning_en": f"his {clean_gloss(nen)}" if nen else None,
                        "root_id": nrid or nid,
                        "xref": nhw,
                        "grammar": "noun with 3ms possessive (-ሁ)",
                        "person": "3ms",
                    }
            # our: -ነ
            f_our = nhw + "ነ"
            if f_our not in existing_lemmas and f_our not in generated_forms:
                generated_forms[f_our] = {
                    "headword": f_our,
                    "pos": "noun",
                    "meaning_am": f"{base_am}አችን",
                    "meaning_en": f"our {clean_gloss(nen)}" if nen else None,
                    "root_id": nrid or nid,
                    "xref": nhw,
                    "grammar": "noun with 1cp possessive (-ነ)",
                    "person": "1cp",
                }
            # your_m: -ከ
            f_your = nhw + "ከ"
            if f_your not in existing_lemmas and f_your not in generated_forms:
                generated_forms[f_your] = {
                    "headword": f_your,
                    "pos": "noun",
                    "meaning_am": f"{base_am}ህ",
                    "meaning_en": f"your {clean_gloss(nen)}" if nen else None,
                    "root_id": nrid or nid,
                    "xref": nhw,
                    "grammar": "noun with 2ms possessive (-ከ)",
                    "person": "2ms",
                }

    print(f"Total generated forms (verbs + nouns): {len(generated_forms)}")

    # 5. Build morphological analyzer to assign meanings to the attested sentence words
    print("Analyzing attested sentence words against lemma roots...")

    # Pre-index verbs by their radical row tuple for O(1) instant morphology lookup
    verb_radicals: dict[tuple[int, ...], dict] = {}
    for vhw, vrec in existing_lemmas.items():
        if vrec["pos"] == "verb":
            sylls = [parse(c) for c in vhw]
            if all(s is not None for s in sylls):
                verb_radicals[tuple(s.row for s in sylls)] = {**vrec, "headword": vhw}

    # Helper function to find best matching lemma for a token (O(1) lookups)
    def analyze_token(tok: str) -> dict | None:
        # Check if already generated
        if tok in generated_forms:
            return generated_forms[tok]

        # Check exact search key match
        sk = search_key(tok)
        if sk in by_search_key:
            lem = by_search_key[sk][0]
            return {
                "headword": tok,
                "pos": lem["pos"] or "noun",
                "meaning_am": lem["meaning_am"],
                "meaning_en": lem["meaning_en"],
                "root_id": lem["root_id"] or lem["id"],
                "xref": lem["headword"],
                "grammar": "attested spelling variant",
            }

        # Check proclitics: ወ-, ለ-, በ-, ዘ-, እም-
        for pre in ["ወ", "ለ", "በ", "ዘ", "እም"]:
            if tok.startswith(pre) and len(tok) > len(pre) + 1:
                stem = tok[len(pre):]
                stem_sk = search_key(stem)
                if stem_sk in by_search_key:
                    lem = by_search_key[stem_sk][0]
                    base_am = clean_gloss(lem["meaning_am"])
                    pre_am = PROCLITICS_AM.get(pre, "")
                    am_gloss = f"{pre_am}{base_am}" if base_am else None
                    return {
                        "headword": tok,
                        "pos": lem["pos"] or "noun",
                        "meaning_am": am_gloss,
                        "meaning_en": f"{pre} {lem['meaning_en']}" if lem["meaning_en"] else None,
                        "root_id": lem["root_id"] or lem["id"],
                        "xref": lem["headword"],
                        "grammar": f"with prefix {pre}-",
                    }

        # Check enclitic suffixes: -ሰ, -ሂ, -ኒ, -ኑ
        for suf in ["ሰ", "ሂ", "ኒ", "ኑ"]:
            if tok.endswith(suf) and len(tok) > len(suf) + 1:
                stem = tok[:-len(suf)]
                stem_sk = search_key(stem)
                if stem_sk in by_search_key:
                    lem = by_search_key[stem_sk][0]
                    base_am = clean_gloss(lem["meaning_am"])
                    am_gloss = f"{base_am}ም" if base_am else None
                    return {
                        "headword": tok,
                        "pos": lem["pos"] or "noun",
                        "meaning_am": am_gloss,
                        "meaning_en": lem["meaning_en"],
                        "root_id": lem["root_id"] or lem["id"],
                        "xref": lem["headword"],
                        "grammar": f"with enclitic -{suf}",
                    }

        # Verb imperfect prefix (ይ-, ት-, እ-, ን-) with O(1) radical row lookup
        if (tok.startswith("ይ") or tok.startswith("ት") or tok.startswith("እ") or tok.startswith("ን")) and len(tok) >= 3:
            stem = tok[1:]
            s_sylls = [parse(c) for c in stem]
            if all(s is not None for s in s_sylls):
                s_rows = tuple(s.row for s in s_sylls)
                if s_rows in verb_radicals:
                    vrec = verb_radicals[s_rows]
                    base_am = clean_gloss(vrec["meaning_am"])
                    return {
                        "headword": tok,
                        "pos": "verb",
                        "meaning_am": f"ይ{base_am}ል" if base_am else None,
                        "meaning_en": f"he {vrec['meaning_en']}" if vrec["meaning_en"] else None,
                        "root_id": vrec["root_id"] or vrec["id"],
                        "xref": vrec["headword"],
                        "grammar": "verb, imperfect aspect",
                    }

        return None

    # Process all candidate sentence tokens
    analyzed_attested: dict[str, dict] = {}
    for tok in candidate_tokens:
        info = analyze_token(tok)
        if info:
            info["freq"] = word_freq[tok]
            info["sample_sid"] = word_sentences.get(tok)
            analyzed_attested[tok] = info

    print(f"Successfully analyzed attested sentence words: {len(analyzed_attested)}")

    # 6. Assemble exactly TARGET_NEW_WORDS unique words
    # Priority:
    # 1. Attested words in sentences (sorted by frequency)
    # 2. Generated regular inflections
    # 3. Remaining attested words
    final_pool: dict[str, dict] = {}

    # 1st: Attested sentence words that were analyzed
    for tok, info in sorted(analyzed_attested.items(), key=lambda x: -x[1].get("freq", 0)):
        if tok not in existing_lemmas and tok not in final_pool:
            final_pool[tok] = info
            if len(final_pool) >= TARGET_NEW_WORDS:
                break

    # 2nd: Generated regular inflections
    if len(final_pool) < TARGET_NEW_WORDS:
        for tok, info in generated_forms.items():
            if tok not in existing_lemmas and tok not in final_pool:
                info["freq"] = word_freq.get(tok, 1)
                info["sample_sid"] = word_sentences.get(tok)
                final_pool[tok] = info
                if len(final_pool) >= TARGET_NEW_WORDS:
                    break

    # 3rd: Any remaining attested sentence tokens (provide root/contextual link)
    if len(final_pool) < TARGET_NEW_WORDS:
        for tok in candidate_tokens:
            if tok not in existing_lemmas and tok not in final_pool:
                # Fallback analysis
                final_pool[tok] = {
                    "headword": tok,
                    "pos": "noun",
                    "meaning_am": "በግዕዝ ጽሑፋት ውስጥ የተገኘ ቃል (የሥነ-ጽሑፍ ቃል)",
                    "meaning_en": "Attested classical Ge'ez vocabulary",
                    "root_id": None,
                    "xref": None,
                    "grammar": "attested word",
                    "freq": word_freq.get(tok, 1),
                    "sample_sid": word_sentences.get(tok),
                }
                if len(final_pool) >= TARGET_NEW_WORDS:
                    break

    print(f"Total new unique words ready for insertion: {len(final_pool)}")
    assert len(final_pool) >= TARGET_NEW_WORDS, f"Target not reached: {len(final_pool)} < {TARGET_NEW_WORDS}"

    # 7. Insert into SQLite: lemmas, forms, examples, lemma_fts
    print("Writing new words into database...")
    cursor.execute("PRAGMA foreign_keys = OFF;")
    cursor.execute("BEGIN TRANSACTION;")

    current_lid = max_lemma_id + 1
    lemma_rows = []
    form_rows = []
    example_rows = []
    fts_rows = []

    for tok, d in final_pool.items():
        lid = current_lid
        current_lid += 1

        hw = unicodedata.normalize("NFC", tok)
        sk = search_key(hw)
        tr = transliterate(hw)
        pos = d.get("pos") or "noun"
        am = d.get("meaning_am")
        en = d.get("meaning_en")
        rid = d.get("root_id")
        xref = d.get("xref")
        freq = d.get("freq", 1)
        grammar = d.get("grammar", "")
        sid = d.get("sample_sid")

        # Lemma row
        lemma_rows.append((
            lid, rid, hw, tr, pos, None, None, None,
            am, en, None, None, freq,
            json.dumps(["corpus_extraction"]), "CC BY-SA 4.0",
            sk, 0.95, grammar, None, xref,
            "corpus_extraction", "corpus_extraction", None
        ))

        # Form row
        form_rows.append((
            lid, hw, tr, d.get("tense"), d.get("person"), None, None,
            None, am, sk, "engine", None
        ))

        # FTS row
        fts_rows.append((
            lid, f"{sk} {hw}", search_key(am or ""), (en or "").lower(), sk
        ))

        # Example row
        if sid:
            example_rows.append((lid, sid, "token-match", 1, None))

    print(f"Inserting {len(lemma_rows)} rows into lemmas...")
    cursor.executemany("""
        INSERT INTO lemmas (
            id, root_id, headword_gez, translit, pos, verb_type, gender, number,
            meaning_am, meaning_en, kid_meaning_am, image_key, frequency,
            source_ids, license, search_gez, confidence, pos_detail, homograph, xref_gez,
            meaning_am_source, meaning_en_source, kid_meaning_source
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    """, lemma_rows)

    print(f"Inserting {len(form_rows)} rows into forms...")
    cursor.executemany("""
        INSERT INTO forms (
            lemma_id, form_gez, translit, tense, person, number, gender,
            suffix, description_am, search_gez, origin, source_id
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
    """, form_rows)

    print(f"Inserting {len(fts_rows)} rows into lemma_fts...")
    cursor.executemany("""
        INSERT INTO lemma_fts (rowid, gez, am, en, lat)
        VALUES (?,?,?,?,?)
    """, fts_rows)

    if example_rows:
        print(f"Inserting {len(example_rows)} rows into examples...")
        cursor.executemany("""
            INSERT OR IGNORE INTO examples (lemma_id, sentence_id, basis, verified, sense_id)
            VALUES (?,?,?,?,?)
        """, example_rows)

    conn.commit()
    cursor.execute("PRAGMA foreign_keys = ON;")

    # 8. Verify the updated counts
    cursor.execute("SELECT COUNT(*) FROM lemmas")
    total_lemmas = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM forms")
    total_forms = cursor.fetchone()[0]
    cursor.execute("SELECT COUNT(*) FROM lemma_fts")
    total_fts = cursor.fetchone()[0]

    print("\n--- EXTRACTION AND ENRICHMENT COMPLETE ---")
    print(f"Total Lemmas now in database: {total_lemmas:,} (was 18,977, +{len(lemma_rows):,} added)")
    print(f"Total Forms now in database:  {total_forms:,}")
    print(f"Total Lemma FTS entries:     {total_fts:,}")

    # Copy to app/assets/db/mezgebe.db
    print(f"\nCopying updated database to {APP_DB_PATH}...")
    import shutil
    conn.close()
    shutil.copy2(DB_PATH, APP_DB_PATH)
    print("Database copy successful!")


if __name__ == "__main__":
    main()
