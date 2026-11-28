/**
 * UnitBanner: Full-width rounded card at the top of each unit.
 * Features:
 * - Unit color theme
 * - Title & Description
 * - Right button that opens unit's grammar reference notes
 */
import { BookOpen, Sparkles } from "lucide-react-native";
import { router } from "expo-router";
import React, { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { UnitPalette } from "../../learn/pathLayout";
import { useSettings } from "../../store/settings";
import { useTheme } from "../../theme/tokens";

interface UnitBannerProps {
  unit: number;
  title_am: string;
  title_en: string;
  completedCount: number;
  totalCount: number;
  palette: UnitPalette;
}

export const UnitBanner = memo(function UnitBanner({
  unit,
  title_am,
  title_en,
  completedCount,
  totalCount,
  palette,
}: UnitBannerProps) {
  const lang = useSettings((s) => s.lang);
  const { fonts } = useTheme();

  const handleOpenNotes = () => {
    router.push("/grammar");
  };

  return (
    <View style={styles.outer}>
      <View
        style={[
          styles.banner,
          {
            backgroundColor: palette.primary,
            borderBottomColor: palette.dark,
          },
        ]}>
        {/* Left Information */}
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Sparkles size={16} color={palette.light} />
            <Text style={[styles.unitSub, { color: palette.light, fontFamily: fonts.uiBold }]}>
              {lang === "en" ? `UNIT ${unit}` : `ክፍል ${unit}`}
            </Text>
          </View>
          <Text style={[styles.unitTitle, { color: "#FFFFFF", fontFamily: fonts.uiBold }]}>
            {title_am}
          </Text>
          {lang === "en" || title_en ? (
            <Text style={[styles.unitDesc, { color: palette.light, fontFamily: fonts.ui }]}>
              {title_en} • {completedCount}/{totalCount} {lang === "en" ? "completed" : "ተጠናቋል"}
            </Text>
          ) : null}
        </View>

        {/* Right Action Button: Guide / Notes */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open Unit Notes"
          onPress={handleOpenNotes}
          style={[styles.guideBtn, { backgroundColor: palette.dark }]}>
          <BookOpen size={20} color="#FFFFFF" />
          <Text style={[styles.guideBtnText, { fontFamily: fonts.uiBold }]}>
            {lang === "am" ? "ማስታወሻ" : "GUIDE"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  outer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 20,
    borderBottomWidth: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
    elevation: 4,
  },
  unitSub: {
    fontSize: 12,
    letterSpacing: 0.6,
  },
  unitTitle: {
    fontSize: 18,
  },
  unitDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  guideBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 14,
  },
  guideBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    letterSpacing: 0.5,
  },
});
