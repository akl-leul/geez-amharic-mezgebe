import sqlite3
import time

conn = sqlite3.connect("app/assets/db/mezgebe.db")

queries = [
    ("Prefix search: ቀተ*", 'gez : ("ቀተ"*)'),
    ("Full word: ቀተለ", 'gez : ("ቀተለ"*)'),
    ("Inflected form: ቀተለት", 'gez : ("ቀተለት"*)'),
    ("Attested text word: ለእግዚአብሔር", 'gez : ("ለእግዚአብሔር"*)'),
    ("Common word: ንጉሥ", 'gez : ("ንጉሥ"*)'),
    ("Long word: ወአስተርአዮሙ", 'gez : ("ወአስተርአዮሙ"*)'),
    ("Latin translit: qad*", 'lat : ("qad"*)'),
]

print("--- SQLite FTS5 Search Benchmark (119,876 words) ---")
times = []
for label, q in queries:
    # 5 runs average
    t0 = time.perf_counter()
    for _ in range(5):
        res = conn.execute("""
            SELECT l.id, l.headword_gez, l.meaning_am 
            FROM lemma_fts f JOIN lemmas l ON l.id = f.rowid 
            WHERE lemma_fts MATCH ? 
            ORDER BY length(l.headword_gez), l.frequency DESC 
            LIMIT 30
        """, (q,)).fetchall()
    duration_ms = (time.perf_counter() - t0) / 5 * 1000
    times.append(duration_ms)
    print(f"{label:<35} -> {duration_ms:5.2f} ms ({len(res)} results)")

print(f"\nAverage search latency: {sum(times)/len(times):.2f} ms")

# Benchmark Amharic search
t0 = time.perf_counter()
res_am = conn.execute("SELECT id, headword_gez, meaning_am FROM lemmas WHERE meaning_am LIKE '%ገደለ%' OR kid_meaning_am LIKE '%ገደለ%' LIMIT 30").fetchall()
ms_am = (time.perf_counter() - t0) * 1000
print(f"Amharic reverse search (ገደለ): {ms_am:.2f} ms ({len(res_am)} results)")
