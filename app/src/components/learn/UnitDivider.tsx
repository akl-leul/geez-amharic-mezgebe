/**
 * UnitDivider: Horizontal dividing line between units with the upcoming unit's title in the middle.
 */
import React, { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSettings } from "../../store/settings";
import { useTheme } from "../../theme/tokens";

interface UnitDividerProps {
  nextUnitTitle_am: string;
  nextUnitTitle_en: string;
}

export const UnitDivider = memo(function UnitDivider({
  nextUnitTitle_am,
  nextUnitTitle_en,
}: UnitDividerProps) {
  const lang = useSettings((s) => s.lang);
  const { c, fonts } = useTheme();

  return (
    <View style={styles.container}>
      <View style={[styles.line, { backgroundColor: c.line }]} />
      <View style={[styles.pill, { backgroundColor: c.surfaceAlt, borderColor: c.line }]}>
        <Text style={[styles.text, { color: c.muted, fontFamily: fonts.uiBold }]}>
          {lang === "en" ? nextUnitTitle_en : nextUnitTitle_am}
        </Text>
      </View>
      <View style={[styles.line, { backgroundColor: c.line }]} />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 18,
    gap: 12,
  },
  line: {
    flex: 1,
    height: 1.5,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  text: {
    fontSize: 12,
  },
});
