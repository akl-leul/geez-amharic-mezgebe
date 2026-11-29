/**
 * Sound and voice for Anbessie's reactions:
 * - Short musical sound effects (assets/sounds/*.wav)
 * - 100% offline bundled Amharic voice speech (assets/sounds/voice/*.mp3)
 *   providing authentic Amharic celebration, praise, encouragement, and mascot reactions.
 *
 * Both follow Settings (sound, voice). Works completely offline with zero cloud dependency.
 */
import { createAudioPlayer, type AudioPlayer } from "expo-audio";
import { useCallback } from "react";
import { useSettings } from "../store/settings";

export type Reaction = "correct" | "combo" | "wrong" | "celebrate" | "roar" | "laugh";

const SOUND_SOURCES: Record<Reaction, number> = {
  correct: require("../../assets/sounds/correct.wav"),
  combo: require("../../assets/sounds/combo.wav"),
  wrong: require("../../assets/sounds/wrong.wav"),
  celebrate: require("../../assets/sounds/celebrate.wav"),
  roar: require("../../assets/sounds/roar.wav"),
  laugh: require("../../assets/sounds/laugh.wav"),
};

/** Bundled offline Amharic voice reactions (spoken by Anbessie the cub) */
const VOICE_SOURCES: Record<Reaction, number[]> = {
  celebrate: [
    require("../../assets/sounds/voice/celebrate_1.mp3"),
    require("../../assets/sounds/voice/celebrate_2.mp3"),
    require("../../assets/sounds/voice/celebrate_3.mp3"),
    require("../../assets/sounds/voice/celebrate_4.mp3"),
    require("../../assets/sounds/voice/celebrate_5.mp3"),
  ],
  correct: [
    require("../../assets/sounds/voice/correct_1.mp3"),
    require("../../assets/sounds/voice/correct_2.mp3"),
    require("../../assets/sounds/voice/correct_3.mp3"),
    require("../../assets/sounds/voice/correct_4.mp3"),
  ],
  combo: [
    require("../../assets/sounds/voice/combo_1.mp3"),
    require("../../assets/sounds/voice/combo_2.mp3"),
  ],
  wrong: [
    require("../../assets/sounds/voice/wrong_1.mp3"),
    require("../../assets/sounds/voice/wrong_2.mp3"),
    require("../../assets/sounds/voice/wrong_3.mp3"),
  ],
  roar: [
    require("../../assets/sounds/voice/roar_1.mp3"),
  ],
  laugh: [
    require("../../assets/sounds/voice/laugh_1.mp3"),
  ],
};

const WELCOME_VOICES: number[] = [
  require("../../assets/sounds/voice/welcome_1.mp3"),
  require("../../assets/sounds/voice/welcome_2.mp3"),
  require("../../assets/sounds/voice/welcome_3.mp3"),
  require("../../assets/sounds/voice/welcome_4.mp3"),
  require("../../assets/sounds/voice/welcome_5.mp3"),
];

const soundPlayers: Partial<Record<Reaction, AudioPlayer>> = {};
function playSound(kind: Reaction) {
  try {
    const p = (soundPlayers[kind] ??= createAudioPlayer(SOUND_SOURCES[kind]));
    void p.seekTo(0).then(() => p.play());
  } catch {
    /* stay silent if audio is unavailable on this device */
  }
}

let activeVoicePlayer: AudioPlayer | null = null;

export function playWelcomeVoice(pageIndex: number) {
  try {
    const src = WELCOME_VOICES[pageIndex];
    if (src === undefined) return;

    if (activeVoicePlayer) {
      try {
        activeVoicePlayer.pause();
      } catch {
        /* ignore */
      }
    }

    const p = createAudioPlayer(src);
    activeVoicePlayer = p;
    void p.seekTo(0).then(() => p.play());
  } catch {
    /* stay silent if audio is unavailable */
  }
}

function playVoice(kind: Reaction) {
  try {
    const clips = VOICE_SOURCES[kind];
    if (!clips || clips.length === 0) return;
    const clip = clips[Math.floor(Math.random() * clips.length)];

    if (activeVoicePlayer) {
      try {
        activeVoicePlayer.pause();
      } catch {
        /* ignore */
      }
    }

    const p = createAudioPlayer(clip);
    activeVoicePlayer = p;
    void p.seekTo(0).then(() => p.play());
  } catch {
    /* stay silent if audio is unavailable */
  }
}

/**
 * Whether this device has Amharic voice enabled.
 * Always true because authentic Amharic audio clips are bundled offline in the app.
 */
export async function hasAmharicVoice() {
  return true;
}

/**
 * Hook providing the feedback() trigger:
 * - Plays the musical chime when sound setting is enabled
 * - Speaks the Amharic celebration / encouragement when voice setting is enabled
 */
export function useFeedback() {
  const sound = useSettings((s) => s.sound);
  const voice = useSettings((s) => s.voice);

  return useCallback(
    (kind: Reaction) => {
      if (sound) {
        playSound(kind);
      }
      if (voice) {
        // When sound chime is also playing, delay voice slightly for a clean fanfare effect
        const delay = sound ? (kind === "celebrate" ? 280 : 160) : 0;
        if (delay > 0) {
          setTimeout(() => {
            playVoice(kind);
          }, delay);
        } else {
          playVoice(kind);
        }
      }
    },
    [sound, voice]
  );
}

/**
 * Hook to play the welcome tutorial page voice spoken by Anbessie
 */
export function useWelcomeVoice() {
  const voice = useSettings((s) => s.voice);
  return useCallback(
    (pageIndex: number) => {
      if (voice) {
        playWelcomeVoice(pageIndex);
      }
    },
    [voice]
  );
}
