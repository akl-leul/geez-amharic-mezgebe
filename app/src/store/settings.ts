/** App settings (Zustand). Persisted in the user database's kv table by src/db/user.ts. */
import { create } from "zustand";
import type { Lang } from "../i18n";

export interface Settings {
  lang: Lang;
  showTranslit: boolean;
  fontScale: number;      // 1 = default; Ethiopic needs larger sizes than Latin
  highContrast: boolean;
  sound: boolean;
  voice: boolean;          // Anbessie speaks praise (device text-to-speech)
}

interface SettingsState extends Settings {
  set: (patch: Partial<Settings>) => void;
  hydrate: (s: Partial<Settings>) => void;
}

export const DEFAULT_SETTINGS: Settings = { lang: "am", showTranslit: true, fontScale: 1, highContrast: false, sound: true, voice: true };

/** Called after every change so the user DB can persist it (set by src/db/user.ts). */
let persist: ((s: Settings) => void) | null = null;
export function onSettingsChange(fn: (s: Settings) => void) { persist = fn; }

export const useSettings = create<SettingsState>((set, get) => ({
  ...DEFAULT_SETTINGS,
  set: (patch) => {
    set(patch);
    const { set: _s, hydrate: _h, ...rest } = get();
    persist?.(rest);
  },
  hydrate: (s) => set(s),
}));
