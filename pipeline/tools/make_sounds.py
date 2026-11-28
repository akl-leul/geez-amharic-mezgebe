"""Synthesize the app's short sound effects (original, no samples): app/assets/sounds/*.wav, 22.05 kHz mono 16-bit.
    python tools/make_sounds.py"""
import wave
from pathlib import Path
import numpy as np

SR = 22050
OUT = Path(__file__).resolve().parents[2] / "app" / "assets" / "sounds"


def tone(freq, dur, vol=0.5, decay=6.0, harmonics=(1.0, 0.35, 0.12)):
    t = np.arange(int(SR * dur)) / SR
    wave_ = sum(a * np.sin(2 * np.pi * freq * (i + 1) * t) for i, a in enumerate(harmonics))
    env = np.exp(-decay * t) * np.minimum(1, t / 0.006)            # soft attack, bell-like decay
    return vol * wave_ * env / sum(harmonics)


def glide(f0, f1, dur, vol=0.45):
    t = np.arange(int(SR * dur)) / SR
    f = f0 + (f1 - f0) * t / dur
    phase = 2 * np.pi * np.cumsum(f) / SR
    env = np.sin(np.pi * np.minimum(1, t / dur)) ** 0.8
    return vol * np.sin(phase) * env


def seq(*parts):
    """[(start_seconds, samples), …] mixed into one buffer."""
    end = max(int(s * SR) + len(x) for s, x in parts)
    out = np.zeros(end)
    for s, x in parts:
        i = int(s * SR)
        out[i:i + len(x)] += x
    return out


def save(name, x):
    x = x / max(1e-9, np.abs(x).max()) * 0.85
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())
    print(name, f"{len(x) / SR:.2f}s")


C5, E5, G5, C6, E6, G6, C7 = 523.25, 659.25, 783.99, 1046.5, 1318.5, 1568.0, 2093.0
save("correct", seq((0, tone(E6, 0.35)), (0.09, tone(G6, 0.45))))
save("combo", seq((0, tone(G6, 0.3)), (0.07, tone(C7, 0.5, vol=0.4))))
save("wrong", seq((0, glide(392, 330, 0.18, 0.35)), (0.16, glide(330, 262, 0.26, 0.32))))
save("celebrate", seq((0, tone(C5, 0.5)), (0.12, tone(E5, 0.5)), (0.24, tone(G5, 0.55)), (0.36, tone(C6, 0.9, decay=3.5)),
                      (0.36, tone(E6, 0.9, vol=0.25, decay=3.5)), (0.55, tone(G6, 0.4, vol=0.2)), (0.7, tone(C7, 0.5, vol=0.15))))
