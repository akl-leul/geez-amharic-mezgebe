import sqlite3, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from mezgebe.fidel import parse, compose
from mezgebe.normalize import search_key

conn = sqlite3.connect(ROOT / "out" / "mezgebe.db")
verbs = conn.execute("SELECT id, headword_gez, verb_type, meaning_am FROM lemmas WHERE pos='verb'").fetchall()
print("Total verb lemmas:", len(verbs))

def is_strong(hw):
    if len(hw) != 3: return False
    sylls = [parse(c) for c in hw]
    if any(s is None for s in sylls): return False
    weak_rows = {0, 2, 8, 16, 20, 25, 26, 29}
    if any(s.row in weak_rows for s in sylls): return False
    return sylls[1].row != sylls[2].row

strong_v = [v for v in verbs if is_strong(v[1])]
print("Strong triradical verbs:", len(strong_v))

# Count unique words in sentences
sentence_words = set()
for (text,) in conn.execute("SELECT text_gez FROM sentences"):
    for tok in re.findall(r"[\u1200-\u137F]+", text):
        if len(tok) > 1:
            sentence_words.add(tok)

print("Unique sentence words (>1 char):", len(sentence_words))
existing_lemmas = set(r[0] for r in conn.execute("SELECT headword_gez FROM lemmas"))
print("Existing lemmas:", len(existing_lemmas))
new_sentence_words = sentence_words - existing_lemmas
print("New unique attested sentence words:", len(new_sentence_words))
