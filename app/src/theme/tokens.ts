/** Design tokens. Every colour, size and font used by the app comes from here. */
import { useColorScheme } from "react-native";
import { useSettings } from "../store/settings";

export const fonts = {
  /** Body Ge'ez text: Abyssinica SIL (designed for Ethiopic, OFL). */
  geez: "AbyssinicaSIL_400Regular",
  /** UI and Amharic: Noto Sans Ethiopic (OFL). */
  ui: "NotoSansEthiopic_400Regular",
  uiBold: "NotoSansEthiopic_700Bold",
} as const;

const light = {
  bg: "#FBF7F0", surface: "#FFFFFF", surfaceAlt: "#F3ECE1", ink: "#221C15", muted: "#6E6457", line: "#E5DCCD",
  accent: "#9A4A16", accentSoft: "#F5E5D6", onAccent: "#FFFFFF",
  ok: "#2E6B3A", okSoft: "#E1EFE2", bad: "#A12F2F", badSoft: "#F7E2E0", warn: "#8A6510", warnSoft: "#F7EDD5",
  gold: "#C99A1D", kidBlue: "#2D7DD2", kidGreen: "#3BA55C", kidPink: "#E2557B", kidYellow: "#F4B400",
};
type Palette = typeof light;
const dark: Palette = {
  bg: "#16130F", surface: "#211C17", surfaceAlt: "#2B251E", ink: "#F3ECE1", muted: "#B3A795", line: "#3A3229",
  accent: "#E59A5F", accentSoft: "#3B2A1D", onAccent: "#1A120B",
  ok: "#7CC48A", okSoft: "#1F3323", bad: "#EF8A84", badSoft: "#3A1F1D", warn: "#E3C068", warnSoft: "#3A3018",
  gold: "#E8C04F", kidBlue: "#6BB0F0", kidGreen: "#6FD08E", kidPink: "#F28BA8", kidYellow: "#FFD45A",
};
const contrast: Palette = {
  ...light, bg: "#FFFFFF", surface: "#FFFFFF", surfaceAlt: "#F0F0F0", ink: "#000000", muted: "#222222",
  line: "#000000", accent: "#7A2E00", accentSoft: "#FFE9D6",
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 6, md: 10, lg: 16, pill: 999 } as const;
/** Minimum touch target: 48dp app-wide, 56dp in the kids' area. */
export const touch = { min: 48, kid: 56 } as const;

/** Base sizes; Ge'ez is set larger than Latin for the same reading comfort. */
const baseSize = { caption: 12, body: 15, geez: 20, geezLarge: 28, title: 20, display: 40 } as const;

export function useTheme() {
  const scheme = useColorScheme();
  const { highContrast, fontScale } = useSettings();
  const c = highContrast ? contrast : scheme === "dark" ? dark : light;
  const size = Object.fromEntries(Object.entries(baseSize).map(([k, v]) => [k, Math.round(v * fontScale)])) as {
    [K in keyof typeof baseSize]: number;
  };
  return { c, size, space, radius, touch, fonts, dark: !highContrast && scheme === "dark" };
}
export type Theme = ReturnType<typeof useTheme>;
