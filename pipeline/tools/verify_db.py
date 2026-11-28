import sqlite3

conn = sqlite3.connect("app/assets/db/mezgebe.db")
print("Total lemmas:", conn.execute("SELECT COUNT(*) FROM lemmas").fetchone()[0])
print("Total forms:", conn.execute("SELECT COUNT(*) FROM forms").fetchone()[0])
print("Total FTS entries:", conn.execute("SELECT COUNT(*) FROM lemma_fts").fetchone()[0])
print("Total examples:", conn.execute("SELECT COUNT(*) FROM examples").fetchone()[0])

print("\nSample 5 extracted lemmas:")
for row in conn.execute("SELECT id, headword_gez, translit, pos, meaning_am, xref_gez FROM lemmas WHERE id > 19876 LIMIT 5"):
    print(row)

print("\nTest FTS search for 'ቀተለት':")
for row in conn.execute("SELECT l.id, l.headword_gez, l.meaning_am FROM lemma_fts f JOIN lemmas l ON l.id = f.rowid WHERE lemma_fts MATCH 'ቀተለት' LIMIT 3"):
    print(row)

print("\nTest FTS search for 'በምድር':")
for row in conn.execute("SELECT l.id, l.headword_gez, l.meaning_am FROM lemma_fts f JOIN lemmas l ON l.id = f.rowid WHERE lemma_fts MATCH 'በምድር' LIMIT 3"):
    print(row)
