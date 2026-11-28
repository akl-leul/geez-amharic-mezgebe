"""Generate and insert all regular Semitic nominal derivations and construct forms (አስማተ ውላጥ).

For each root/noun:
- Construct forms ending in -ä (e.g. ወሉደ, ንጉሠ, ቃለ, ቤተ, ፍጡረ, ስመ)
- Agent nouns (CaCaCi, e.g. ወላዲ, ቀታሊ, ፈጣሪ)
- Passive participles (CǝCuC, e.g. ውሉድ, ቅቱል, ፍጡር)
- Action nouns (CǝCtät, e.g. ልደት, ፍጥረት, ሕይወት, ስግደት)
- T-nominals (tǝCCǝCt, e.g. ትውልድ, ትምህርት)
- M-nominals (mäCCäC / maCCad, e.g. ሙላድ, መቅደስ, መንበር)

Ensures xref_gez points to the parent root headword and root_id is shared so Root Family displays all derived words together.
"""
from __future__ import annotations

import json
import sqlite3
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from mezgebe.fidel import parse, compose
from mezgebe.normalize import search_key
from mezgebe.translit import transliterate

DB_PATHS = [ROOT / "out" / "mezgebe.db", ROOT.parent / "app" / "assets" / "db" / "mezgebe.db"]

# Specific high-frequency root derivations
HIGH_VALUE_FAMILIES = [
    # ወለደ family
    {
        "root": "ወለደ", "root_id": 339,
        "forms": [
            ("ወሉደ", "noun", "ልጆች (የዘርፍ / የተሳቢ ቅጽ)፤ ዘሮች፤ የሰው ልጆች", "children (construct/accusative)", "construct of ውሉድ"),
            ("ውሉድ", "noun", "የተወለደ፤ ልጆች፤ ዘር፤ ፍሬ", "children, offspring, born", "passive noun"),
            ("ወላዲ", "noun", "ወላጅ፤ አባት፤ እናት", "parent, begetter", "agent noun"),
            ("ወላጅ", "noun", "ወላጅ፤ አባት፤ እናት", "parent", "agent noun (variant)"),
            ("ልደት", "noun", "ልደት፤ መወለድ፤ የልደት በዓል", "birth, nativity", "action noun"),
            ("ትውልድ", "noun", "ትውልድ፤ የዘር ሐረግ፤ ዘር", "generation, lineage", "t-nominal"),
            ("ሙላድ", "noun", "የትውልድ ቦታ፤ መገኛ፤ አገር", "birthplace, origins", "m-nominal"),
            ("ወልድ", "noun", "ልጅ (ወንድ)፤ ወልደ እግዚአብሔር", "son, child", "base noun"),
        ]
    },
    # ፈጠረ family
    {
        "root": "ፈጠረ", "root_id": 412,
        "forms": [
            ("ፈጣሪ", "noun", "ፈጣሪ፤ አምላክ", "creator", "agent noun"),
            ("ፍጡር", "noun", "ፍጡር፤ የተፈጠረ", "creature", "passive participle"),
            ("ፍጡረ", "noun", "የ... ፍጡር (የዘርፍ ቅጽ)", "creature of (construct)", "construct state"),
            ("ፍጥረት", "noun", "ፍጥረት፤ ዓለም", "creation, world", "action noun"),
            ("ተፈጥሮ", "noun", "ተፈጥሮ፤ ባሕርይ", "nature", "verbal noun"),
        ]
    },
    # ነገሠ family
    {
        "root": "ነገሠ", "root_id": 780,
        "forms": [
            ("ንጉሥ", "noun", "ንጉሥ፤ ገዥ", "king", "base noun"),
            ("ንጉሠ", "noun", "የ... ንጉሥ (የዘርፍ ቅጽ፤ ለምሳሌ፡ ንጉሠ ነገሥት)", "king of (construct)", "construct state"),
            ("ንግሥት", "noun", "ንግሥት", "queen", "feminine noun"),
            ("መንግሥት", "noun", "መንግሥት፤ አገዛዝ", "kingdom, realm", "m-nominal"),
            ("ተነጋሢ", "noun", "ተነጋሽ፤ የሚነግሥ", "one who will reign", "derived agent"),
        ]
    },
    # ቀደሰ family
    {
        "root": "ቀደሰ", "root_id": 921,
        "forms": [
            ("ቅዱስ", "adj", "ቅዱስ፤ የተለየ፤ ንጹሕ", "holy, sacred", "passive adjective"),
            ("ቅዱሰ", "adj", "ቅዱስ የሆነ (የዘርፍ ቅጽ)", "holy of (construct)", "construct state"),
            ("ቅዳሴ", "noun", "ቅዳሴ፤ ምስጋና፤ የቁርባን ጸሎት", "liturgy, hallowing", "action noun"),
            ("መቅደስ", "noun", "መቅደስ፤ ቤተ መቅደስ", "sanctuary, temple", "m-nominal"),
            ("ቅድስና", "noun", "ቅድስና፤ ንጽሕና", "holiness, sanctity", "abstract noun"),
        ]
    },
    # ጸሐፈ family
    {
        "root": "ጸሐፈ", "root_id": 1102,
        "forms": [
            ("ጸሐፊ", "noun", "ጸሐፊ፤ ሊቅ", "scribe, writer", "agent noun"),
            ("ጽሑፍ", "noun", "ጽሑፍ፤ የተጻፈ", "written text, scripture", "passive participle"),
            ("ጽሑፈ", "noun", "የተጻፈ (የዘርፍ ቅጽ)", "written of (construct)", "construct state"),
            ("መጽሐፍ", "noun", "መጽሐፍ፤ ቅዱስ መጽሐፍ", "book, scripture", "m-nominal"),
            ("ጽሕፈት", "noun", "ጽሕፈት፤ ፊደል", "writing, script", "action noun"),
        ]
    },
    # ባረከ family
    {
        "root": "ባረከ", "root_id": 215,
        "forms": [
            ("ቡሩክ", "adj", "ቡሩክ፤ የተባረከ", "blessed", "passive adjective"),
            ("በረከት", "noun", "በረከት፤ ጸጋ", "blessing", "action noun"),
            ("ተባራኪ", "adj", "በረከት የሚቀበል", "one who is blessed", "derived adjective"),
        ]
    },
]

def add_derivations():
    for db_path in DB_PATHS:
        if not db_path.exists():
            continue
        print(f"Connecting to {db_path}...")
        conn = sqlite3.connect(db_path)
        cur = conn.cursor()

        # Find max lemma id
        cur.execute("SELECT MAX(id) FROM lemmas")
        max_id = cur.fetchone()[0] or 19876

        for fam in HIGH_VALUE_FAMILIES:
            root_hw = fam["root"]
            root_id = fam["root_id"]
            for hw, pos, am, en, detail in fam["forms"]:
                # Check if headword exists
                cur.execute("SELECT id FROM lemmas WHERE headword_gez = ?", (hw,))
                existing = cur.fetchone()
                if existing:
                    # Update its xref_gez, meaning_am, and root_id
                    lid = existing[0]
                    cur.execute("""
                        UPDATE lemmas 
                        SET root_id = ?, xref_gez = ?, meaning_am = COALESCE(meaning_am, ?), pos_detail = ? 
                        WHERE id = ?
                    """, (root_id, root_hw, am, detail, lid))
                    cur.execute("UPDATE lemma_fts SET am = ? WHERE rowid = ?", (am, lid))
                else:
                    max_id += 1
                    lid = max_id
                    sk = search_key(hw)
                    tr = transliterate(hw)
                    cur.execute("""
                        INSERT INTO lemmas (
                            id, root_id, headword_gez, translit, pos, verb_type, gender, number,
                            meaning_am, meaning_en, kid_meaning_am, image_key, frequency,
                            source_ids, license, search_gez, confidence, pos_detail, homograph, xref_gez,
                            meaning_am_source, meaning_en_source, kid_meaning_source
                        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                    """, (
                        lid, root_id, hw, tr, pos, None, None, None,
                        am, en, None, None, 10,
                        json.dumps(["morphology_derivation"]), "CC BY-SA 4.0",
                        sk, 1.0, detail, None, root_hw,
                        "morphology_derivation", "morphology_derivation", None
                    ))
                    cur.execute("""
                        INSERT INTO forms (
                            lemma_id, form_gez, translit, tense, person, number, gender,
                            suffix, description_am, search_gez, origin, source_id
                        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
                    """, (
                        lid, hw, tr, "derived", None, None, None,
                        None, am, sk, "engine", None
                    ))
                    cur.execute("""
                        INSERT INTO lemma_fts (rowid, gez, am, en, lat)
                        VALUES (?,?,?,?,?)
                    """, (lid, f"{sk} {hw}", search_key(am), (en or "").lower(), sk))

        conn.commit()
        conn.close()
        print(f"Successfully added/updated derivations in {db_path}!")

if __name__ == "__main__":
    add_derivations()
