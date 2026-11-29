"""Synthesize offline Amharic voice clips for Anbessie: app/assets/sounds/voice/*.mp3
Uses edge-tts with am-ET-AmehaNeural (tuned for young lion cub pitch and speed).
Run: python pipeline/tools/make_voice.py
"""
import asyncio
from pathlib import Path
import edge_tts

VOICE = "am-ET-AmehaNeural"
RATE = "+10%"
PITCH = "+20Hz"

OUT_DIR = Path(__file__).resolve().parents[2] / "app" / "assets" / "sounds" / "voice"

PHRASES = {
    # Celebrations (lesson complete, game won with 2-3 stars, onboarding finish)
    "celebrate_1": "ድንቅ ነው! ትምህርቱን ጨረስክ!",
    "celebrate_2": "እንኳን ደስ አለህ! በጣም ጎበዝ ነህ!",
    "celebrate_3": "ታላቅ ድል! በጣም ጎበዝ!",
    "celebrate_4": "ጎበዝ! ድንቅ ውጤት ነው!",
    "celebrate_5": "እልልል! ድንቅ ሥራ!",
    # Correct answer feedback
    "correct_1": "ጎበዝ!",
    "correct_2": "ትክክል ነው!",
    "correct_3": "በጣም ጥሩ!",
    "correct_4": "አሪፍ ነው!",
    # Wrong answer / gentle encouragement
    "wrong_1": "ምንም አይደለም፤ እንደገና ሞክር።",
    "wrong_2": "አይዞህ፤ ተጠግተሃል!",
    "wrong_3": "እንደገና ሞክር።",
    # Streak / Combos
    "combo_1": "እሳት ነህ! ቀጥልበት!",
    "combo_2": "ቀጥልበት! በጣም አሪፍ!",
    # Mascot interaction (PathNode / Mascot tap)
    "roar_1": "ግሣፅ! ግዕዝ ቀላል ነው!",
    "laugh_1": "ሀሀሀ! በጣም ጎበዝ ነህ!",
    # Welcome Screen tutorial pages
    "welcome_1": "ሰላም! እኔ አንበሴ ነኝ!",
    "welcome_2": "ፊደላትን አብረን እንማር!",
    "welcome_3": "ከመቶ ሺህ በላይ ቃላት በመዳፍህ!",
    "welcome_4": "ቅዱሳት መጻሕፍትን አንብብ!",
    "welcome_5": "ተዘጋጅተሃል? እንጀምር!",
}


async def generate():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for name, text in PHRASES.items():
        out_file = OUT_DIR / f"{name}.mp3"
        comm = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH)
        await comm.save(str(out_file))
        print(f"Generated {name}.mp3: {text} ({out_file.stat().st_size} bytes)")


if __name__ == "__main__":
    asyncio.run(generate())
