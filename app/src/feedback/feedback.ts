/**
 * Sound and voice for Anbessie's reactions: a short effect (assets/sounds, synthesized by
 * pipeline/tools/make_sounds.py) and a spoken phrase through the phone's own text-to-speech. Amharic is used when the
 * device has an Amharic voice; otherwise English; nothing is downloaded. Both follow Settings (sound, voice).
 */
import { createAudioPlayer, type AudioPlayer } from "expo-audio";
import * as Speech from "expo-speech";
import { useCallback } from "react";
import { translate } from "../i18n";
import { useSettings } from "../store/settings";

export type Reaction = "correct" | "combo" | "wrong" | "celebrate" | "roar" | "laugh";

const SOURCES: Record<Reaction, number> = {
  correct: require("../../assets/sounds/correct.wav"),
  combo: require("../../assets/sounds/combo.wav"),
  wrong: require("../../assets/sounds/wrong.wav"),
  celebrate: require("../../assets/sounds/celebrate.wav"),
  roar: require("../../assets/sounds/roar.wav"),
  laugh: require("../../assets/sounds/laugh.wav"),
};
 

const players: Partial<Record<Reaction, AudioPlayer>> = {};
function play(kind: Reaction) {
  try {
    const p = (players[kind] ??= createAudioPlayer(SOURCES[kind]));
    void p.seekTo(0).then(() => p.play());
  } catch { /* no audio on this device: stay silent */ }
}

/** The voice to use: an Amharic one if the device has it (checked once), else English, else none. */
let voiceLang: Promise<{ am: string | null; en: string | null }> | null = null;
function voices() {
  voiceLang ??= Speech.getAvailableVoicesAsync().then((vs) => ({
    am: vs.find((v) => v.language.toLowerCase().startsWith("am"))?.language ?? null,
    en: vs.find((v) => v.language.toLowerCase().startsWith("en"))?.language ?? "en-US",
  })).catch(() => ({ am: null, en: "en-US" }));
  return voiceLang;
}

/** Whether this device can speak Amharic (for the Settings note). */
export async function hasAmharicVoice() { return !!(await voices()).am; }

function say(kind: Reaction, uiLang: string) {
  if (kind === "combo" || kind === "roar" || kind === "laugh") return;
  void voices().then((v) => {
    const lang = uiLang === "am" && v.am ? "am" : "en";
    const phrases = translate(lang as "am" | "en", `voice.${kind}`).split("|");
    const text = phrases[Math.floor(Math.random() * phrases.length)];
    Speech.stop();
    // a cub's voice: a little higher and quicker than the default
    Speech.speak(text, { language: lang === "am" ? v.am! : v.en ?? "en-US", pitch: 1.25, rate: 1.0 });
  });
}

/** react("correct") etc.: plays the effect and says a phrase, as Settings allow. */
export function useFeedback() {
  const sound = useSettings((s) => s.sound);
  const voice = useSettings((s) => s.voice);
  const lang = useSettings((s) => s.lang);
  return useCallback((kind: Reaction) => {
    if (sound) play(kind);
    if (voice && kind !== "combo") say(kind, lang);
  }, [sound, voice, lang]);
}
