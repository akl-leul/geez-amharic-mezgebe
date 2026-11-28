import sqlite3

COMMON_MAP = {
    "ነበረ": "መቀመጥ፤ መኖር",
    "አእመረ": "ማወቅ፤ መረዳት",
    "መጽአ": "መምጣት፤ መድረስ",
    "ይቤ": "አለ፤ ተናገረ",
    "ቦአ": "መግባት",
    "ወጽአ": "መውጣት",
    "ሖረ": "መሄድ",
    "ሰምዐ": "መስማት",
    "ርእየ": "ማየት",
    "ሀሎ": "መኖር፤ አለ",
    "ኮነ": "መሆን",
    "ገብረ": "ማድረግ፤ መሥራት",
    "ቀተለ": "መግደል",
    "ፈነወ": "መላክ",
    "ባረከ": "መባረክ",
    "ሰገደ": "መስገድ",
    "ጸለየ": "መጸለይ",
    "ተነሥአ": "መነሣት",
    "ውእቱ": "እርሱ (ነው)",
    "ይእቲ": "እርሷ (ነች)",
    "ዝንቱ": "ይህ",
    "ዛቲ": "ይህች",
    "አነ": "እኔ",
    "አንተ": "አንተ",
    "ንሕነ": "እኛ",
    "ናሁ": "እነሆ",
    "እስመ": "ምክንያቱም፤ ስለሆነ",
    "ሶበ": "በ... ጊዜ",
    "ከመ": "እንደ፤ ዘንድ",
    "እንዘ": "እያለ፤ ሲ...",
}

for p in ["pipeline/out/mezgebe.db", "app/assets/db/mezgebe.db"]:
    conn = sqlite3.connect(p)
    cur = conn.cursor()
    c = 0
    for hw, am in COMMON_MAP.items():
        cur.execute("UPDATE lemmas SET meaning_am = ? WHERE headword_gez = ? AND (meaning_am IS NULL OR meaning_am LIKE '%በግዕዝ ጽሑፋት%')", (am, hw))
        c += cur.rowcount
    conn.commit()
    conn.close()
    print(f"[{p}] Updated {c} base lemmas with exact meanings")
