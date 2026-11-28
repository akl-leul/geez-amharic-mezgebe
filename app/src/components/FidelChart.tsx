/**
 * The complete fidel chart (የፊደል ገበታ), built from the Unicode layout:
 *  - the 26 Ge'ez letters in all 7 orders, plus the 8th order (ዲቃላ) where it exists;
 *  - the labiovelars ቈ ኰ ጐ ኈ (ዲቃላ ፊደላት) in their 5 orders;
 *  - the letters Amharic added (ሸ ቸ ኘ ኸ ዠ ጀ ጨ ቨ …), marked as not Ge'ez;
 *  - the Ge'ez numerals and punctuation.
 * Tapping a letter shows its transliteration.
 */
import { useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { compose, ORDER_NAMES, syllableToLatin } from "../engine";
import { useT } from "../i18n";
import { useTheme } from "../theme/tokens";
import { Body, Label } from "./ui";

/** Ge'ez alphabet order: ሀ ለ ሐ መ ሠ ረ ሰ ቀ በ ተ ኀ ነ አ ከ ወ ዐ ዘ የ ደ ገ ጠ ጰ ጸ ፀ ፈ ፐ (rows of the Unicode block). */
const GEEZ_ROWS = [0, 1, 2, 3, 4, 5, 6, 8, 12, 14, 16, 18, 20, 21, 25, 26, 27, 29, 30, 33, 36, 38, 39, 40, 41, 42];
/** Labiovelar rows: ቈ ኈ ኰ ጐ (Ge'ez), plus ቘ ዀ used outside Ge'ez. */
const LABIO_ROWS = [9, 17, 22, 34];
const LABIO_ORDERS = [0, 2, 3, 4, 5];
/** Letters added for Amharic (and other languages): ሸ ቨ ቸ ኘ ኸ ዠ ጀ ጨ. */
const AMHARIC_ROWS = [7, 13, 15, 19, 23, 28, 32, 37];
const NUMERALS: [string, number][] = [
  ["፩", 1], ["፪", 2], ["፫", 3], ["፬", 4], ["፭", 5], ["፮", 6], ["፯", 7], ["፰", 8], ["፱", 9],
  ["፲", 10], ["፳", 20], ["፴", 30], ["፵", 40], ["፶", 50], ["፷", 60], ["፸", 70], ["፹", 80], ["፺", 90], ["፻", 100], ["፼", 10000],
];
const MARKS = ["፡", "።", "፣", "፤", "፥", "፦", "፧", "፨"];

export function FidelChart() {
  const t = useT();
  const { c, fonts, size, radius } = useTheme();
  const [picked, setPicked] = useState<string | null>(null);
  // all 8 columns must fit on a phone screen (screen padding 16 + card padding 16, on each side)
  const { width } = useWindowDimensions();
  const W = Math.max(30, Math.min(52, Math.floor((Math.min(width, 600) - 64) / 8)));
  const cell = (ch: string | null, k: number, dim = false) => (
    <Pressable key={k} disabled={!ch} onPress={() => ch && setPicked(ch)} accessibilityRole={ch ? "button" : undefined}
      accessibilityLabel={ch ? `${ch} ${syllableToLatin(ch) ?? ""}` : undefined}
      style={{ width: W, height: W + 2, alignItems: "center", justifyContent: "center", borderRadius: radius.sm,
        backgroundColor: ch && picked === ch ? c.accentSoft : "transparent" }}>
      <Text style={{ fontFamily: fonts.geez, fontSize: Math.min(size.geez + 2, W * 0.62), color: dim ? c.muted : c.ink }}>{ch ?? ""}</Text>
    </Pressable>
  );
  const header = (cols: number[]) => (
    <View style={{ flexDirection: "row" }}>
      {cols.map((o) => (
        <Text key={o} numberOfLines={1} adjustsFontSizeToFit style={{ width: W, textAlign: "center", fontFamily: fonts.ui, fontSize: Math.min(size.caption, W * 0.3), color: c.muted }}>{ORDER_NAMES[o][0]}</Text>
      ))}
    </View>
  );
  const table = (rows: number[], cols: number[], dim = false) => (
    <View>
      {header(cols)}
      {rows.map((r) => <View key={r} style={{ flexDirection: "row" }}>{cols.map((o) => cell(compose(r, o), o, dim))}</View>)}
    </View>
  );
  return (
    <View style={{ gap: 12 }}>
      {picked ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: radius.md, backgroundColor: c.accentSoft }}>
          <Text style={{ fontFamily: fonts.geez, fontSize: size.display, color: c.ink }}>{picked}</Text>
          <Body>{syllableToLatin(picked) ?? ""}</Body>
        </View>
      ) : <Body muted>{t("fidel.tap")}</Body>}

      <Label>{t("fidel.geez26")}</Label>
      {table(GEEZ_ROWS, [0, 1, 2, 3, 4, 5, 6, 7])}

      <Label>{t("fidel.labio")}</Label>
      {table(LABIO_ROWS, LABIO_ORDERS)}

      <Label>{t("fidel.amharicAdded")}</Label>
      <Body muted>{t("fidel.amharicNote")}</Body>
      {table(AMHARIC_ROWS, [0, 1, 2, 3, 4, 5, 6, 7], true)}

      <Label>{t("fidel.numbers")}</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {NUMERALS.map(([g, n]) => (
          <View key={g} style={{ width: 64, alignItems: "center", padding: 4, borderRadius: radius.sm, backgroundColor: c.surfaceAlt }}>
            <Text style={{ fontFamily: fonts.geez, fontSize: size.geez + 2, color: c.ink }}>{g}</Text>
            <Text style={{ fontFamily: fonts.ui, fontSize: size.caption, color: c.muted }}>{n}</Text>
          </View>
        ))}
      </View>

      <Label>{t("fidel.marks")}</Label>
      <View style={{ gap: 4 }}>
        {MARKS.map((m) => (
          <View key={m} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
            <Text style={{ width: 40, textAlign: "center", fontFamily: fonts.geez, fontSize: size.geezLarge, color: c.ink }}>{m}</Text>
            <Body>{t(`fidel.mark.${m.codePointAt(0)!.toString(16)}`)}</Body>
          </View>
        ))}
      </View>
    </View>
  );
}
