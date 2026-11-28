"""Print the transliteration table as Markdown (pasted into docs/SCHEMA.md). Generated from code, so it can't drift."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.stdout.reconfigure(encoding="utf-8")

from mezgebe import fidel  # noqa: E402
from mezgebe.translit import syllable_to_latin  # noqa: E402

hdr = [a for a, _ in fidel.ORDER_NAMES]
print("| | " + " | ".join(f"{a} ({i+1})" for i, a in enumerate(hdr)) + " |")
print("|---" * 9 + "|")
for row in range(len(fidel.ROW_CONSONANT)):
    cells = []
    for o in range(8):
        ch = fidel.compose(row, o)
        cells.append(f"{ch} {syllable_to_latin(ch)}" if ch and syllable_to_latin(ch) else "")
    tag = "" if row in fidel.GEEZ_ROWS else " ⁽ᵃᵐ⁾"
    print(f"| **{fidel.ROW_CONSONANT[row]}**{tag} | " + " | ".join(cells) + " |")
