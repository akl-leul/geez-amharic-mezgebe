/**
 * In-app fidel keyboard: tap a consonant, then pick its vowel order (1st–8th). Many phones have no good
 * Ethiopic keyboard, so the search box, translator and games all use this. Built from the Unicode layout.
 */
import { Delete, Space, X } from "lucide-react-native";
import type { Icon } from "./ui";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { compose, ROW_CONSONANT } from "../engine";
import { useT } from "../i18n";
import { useTheme } from "../theme/tokens";

/** Consonant rows in the traditional ሀ ለ ሐ መ … order (Ge'ez first, Amharic additions included). */
const ROWS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 14, 15, 16, 18, 19, 20, 21, 23, 25, 26, 27, 28, 29, 30, 32, 33, 36, 37, 38, 39, 40, 41, 42];
const PUNCT = ["፡", "።", "፣", "፤", "፧"];

export function FidelKeyboard({ onKey, onBackspace }: { onKey: (s: string) => void; onBackspace: () => void }) {
  const { c, fonts, radius } = useTheme();
  const t = useT();
  const [row, setRow] = useState<number | null>(null);
  const key = (label: string | Icon, onPress: () => void, wide = false, a11y?: string) => (
    <Pressable key={(typeof label === "string" ? label : "") + (a11y ?? "")} onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y ?? (typeof label === "string" ? label : "")}
      style={({ pressed }) => ({
        minWidth: wide ? 64 : 40, height: 44, margin: 2, borderRadius: radius.sm, alignItems: "center", justifyContent: "center",
        backgroundColor: pressed ? c.accentSoft : c.surface, borderWidth: 1, borderColor: c.line, paddingHorizontal: 6,
      })}>
      {typeof label === "string"
        ? <Text style={{ fontFamily: fonts.geez, fontSize: 20, color: c.ink }}>{label}</Text>
        : (() => { const I = label; return <I color={c.ink} size={20} />; })()}
    </Pressable>
  );
  return (
    <View accessibilityLabel={t("common.keyboard")} style={{ backgroundColor: c.surfaceAlt, borderRadius: radius.md, padding: 6 }}>
      {row !== null ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center" }}>
          {Array.from({ length: 8 }, (_, o) => compose(row, o)).filter((x): x is string => !!x)
            .map((ch) => key(ch, () => { onKey(ch); setRow(null); }))}
          {key(X, () => setRow(null), true, t("common.close"))}
        </View>
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center" }}>
          {ROWS.map((r) => key(compose(r, 0)!, () => setRow(r), false, `${compose(r, 0)} ${ROW_CONSONANT[r]}`))}
          {PUNCT.map((p) => key(p, () => onKey(p)))}
          {key(Space, () => onKey(" "), true, "space")}
          {key(Delete, onBackspace, true, "backspace")}
        </View>
      )}
    </View>
  );
}
