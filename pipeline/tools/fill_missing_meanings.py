import sqlite3

LATIN_AM_MAP = {
    "venire": "መምጣት፤ መድረስ",
    "sedere": "መቀመጥ፤ መኖር",
    "cognoscere": "ማወቅ፤ መረዳት",
    "scire": "ማወቅ፤ መረዳት",
    "videre": "ማየት፤ መመልከት",
    "audire": "መስማት",
    "ire": "መሄድ",
    "intrare": "መግባት",
    "exire": "መውጣት",
    "facere": "ማድረግ፤ መሥራት",
    "dare": "መስጠት",
    "accipere": "መቀበል",
    "dicere": "ማለት፤ መናገር",
    "loqui": "መናገር",
    "posse": "መቻል",
    "velle": "መውደድ፤ መፈለግ",
    "amare": "መውደድ",
    "orare": "መጸለይ፤ መለመን",
    "benedicere": "መባረክ",
    "mittere": "መላክ",
    "surgere": "መነሣት",
    "cadere": "መውደቅ",
    "mori": "መሞት",
    "vivere": "መኖር፤ በሕይወት መኖር",
    "quaerere": "መፈለግ",
    "invenire": "ማግኘት",
}

def update_db(path):
    conn = sqlite3.connect(path)
    cur = conn.cursor()
    
    # 1. Check lemmas with null meaning_am
    cur.execute("""
        SELECT l.id, l.headword_gez, s.definition_la 
        FROM lemmas l 
        LEFT JOIN senses s ON s.lemma_id = l.id 
        WHERE l.meaning_am IS NULL AND l.kid_meaning_am IS NULL
    """)
    rows = cur.fetchall()
    print(f"[{path}] Found {len(rows)} lemmas with null meaning_am")
    
    updates = []
    for lid, hw, la in rows:
        am = None
        if la:
            la_clean = la.lower()
            for lat_kw, am_trans in LATIN_AM_MAP.items():
                if lat_kw in la_clean:
                    am = am_trans
                    break
        if am:
            updates.append((am, lid))
            
    print(f"[{path}] Updating {len(updates)} lemmas with curated Amharic meanings...")
    cur.executemany("UPDATE lemmas SET meaning_am = ? WHERE id = ?", updates)
    
    # Update FTS table for these rows
    for am, lid in updates:
        cur.execute("UPDATE lemma_fts SET am = ? WHERE rowid = ?", (am, lid))
        
    conn.commit()
    conn.close()

update_db("pipeline/out/mezgebe.db")
update_db("app/assets/db/mezgebe.db")
print("Done updating missing meanings!")
