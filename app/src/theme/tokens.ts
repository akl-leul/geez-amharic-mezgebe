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
  bg: "#FAF7F2", surface: "#FFFFFF", surfaceAlt: "#F5EFE6", ink: "#221C15", muted: "#73685B", line: "#EAE0D2",
  accent: "#E87A1E", accentSoft: "#FFF0E0", onAccent: "#FFFFFF",
  ok: "#2E7D32", okSoft: "#E8F5E9", bad: "#D32F2F", badSoft: "#FFEBEE", warn: "#F57F17", warnSoft: "#FFF8E1",
  gold: "#F59E0B", kidBlue: "#2563EB", kidGreen: "#16A34A", kidPink: "#EC4899", kidYellow: "#EAB308", kidPurple: "#9333EA",
};
type Palette = typeof light;
const dark: Palette = {
  bg: "#16130F", surface: "#211C17", surfaceAlt: "#2B251E", ink: "#F3ECE1", muted: "#B3A795", line: "#3A3229",
  accent: "#F59E42", accentSoft: "#3B2A1D", onAccent: "#1A120B",
  ok: "#7CC48A", okSoft: "#1F3323", bad: "#EF8A84", badSoft: "#3A1F1D", warn: "#E3C068", warnSoft: "#3A3018",
  gold: "#FBBF24", kidBlue: "#60A5FA", kidGreen: "#4ADE80", kidPink: "#F472B6", kidYellow: "#FDE047", kidPurple: "#C084FC",
};
const contrast: Palette = {
  ...light, bg: "#FFFFFF", surface: "#FFFFFF", surfaceAlt: "#F0F0F0", ink: "#000000", muted: "#222222",
  line: "#000000", accent: "#C25E00", accentSoft: "#FFE8D6",
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 14, lg: 20, pill: 999 } as const;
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
