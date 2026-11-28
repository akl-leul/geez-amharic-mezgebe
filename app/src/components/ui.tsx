/** Small shared UI kit. Everything reads colours/sizes from the theme tokens. */
import { Star } from "lucide-react-native";
import { type ComponentType, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { transliterate } from "../engine";
import { useSettings } from "../store/settings";
import { useTheme } from "../theme/tokens";

export function Screen({ children, scroll = true, style }: { children: ReactNode; scroll?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c, space } = useTheme();
  const body = <View style={[{ padding: space.lg, gap: space.lg }, style]}>{children}</View>;
  return (
    <SafeAreaView edges={["left", "right"]} style={{ flex: 1, backgroundColor: c.bg }}>
      {scroll ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 48 }}>{body}</ScrollView> : body}
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c, radius, space } = useTheme();
  return (
    <View style={[{ backgroundColor: c.surface, borderRadius: radius.lg, padding: space.lg, gap: space.sm,
      borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }, style]}>
      {children}
    </View>
  );
}

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const { c, size, fonts } = useTheme();
  return <Text accessibilityRole="header" style={[{ color: c.ink, fontSize: size.title, fontFamily: fonts.uiBold }, style]}>{children}</Text>;
}

export function Label({ children }: { children: ReactNode }) {
  const { c, size, fonts } = useTheme();
  return <Text style={{ color: c.muted, fontSize: size.caption, fontFamily: fonts.uiBold, letterSpacing: 0.4 }}>{children}</Text>;
}

export function Body({ children, muted, style, numberOfLines }: { children: ReactNode; muted?: boolean; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const { c, size, fonts } = useTheme();
  return <Text numberOfLines={numberOfLines} style={[{ color: muted ? c.muted : c.ink, fontSize: size.body, fontFamily: fonts.ui, lineHeight: size.body * 1.5 }, style]}>{children}</Text>;
}

/** Ge'ez text, optionally with its transliteration underneath (settings: showTranslit). */
export function Geez({ text, size: sz = "geez", translit, style, selectable }: {
  text: string; size?: "geez" | "geezLarge" | "display" | "body"; translit?: boolean; style?: StyleProp<TextStyle>; selectable?: boolean;
}) {
  const { c, size, fonts } = useTheme();
  const show = useSettings((s) => s.showTranslit);
  const fs = size[sz];
  return (
    <View>
      <Text selectable={selectable} style={[{ color: c.ink, fontSize: fs, fontFamily: fonts.geez, lineHeight: fs * 1.45 }, style]}>{text}</Text>
      {(translit ?? show) ? <Text style={{ color: c.muted, fontSize: Math.max(12, fs * 0.55), fontStyle: "italic" }}>{transliterate(text)}</Text> : null}
    </View>
  );
}

/** A Lucide icon component (lucide-react-native). The app uses icons, never emoji. */
export type Icon = ComponentType<{ color?: string; size?: number; fill?: string; strokeWidth?: number }>;

export function Button({ title, onPress, kind = "primary", disabled, kid, style, accessibilityLabel, icon: I, iconAfter: After }: {
  title: string; onPress: () => void; kind?: "primary" | "ghost" | "ok" | "bad"; disabled?: boolean; kid?: boolean;
  style?: StyleProp<ViewStyle>; accessibilityLabel?: string; icon?: Icon; iconAfter?: Icon;
}) {
  const { c, radius, touch, fonts, size } = useTheme();
  const bg = { primary: c.accent, ghost: "transparent", ok: c.ok, bad: c.bad }[kind];
  const fg = kind === "ghost" ? c.accent : c.onAccent;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{
        minHeight: kid ? touch.kid : touch.min, paddingHorizontal: 18, borderRadius: radius.md, backgroundColor: bg,
        alignItems: "center", justifyContent: "center", opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
        borderWidth: kind === "ghost" ? 1 : 0, borderColor: c.accent, flexDirection: "row", gap: 8,
      }, style]}>
      {I ? <I color={fg} size={kid ? 22 : 18} /> : null}
      {title ? <Text style={{ color: fg, fontFamily: fonts.uiBold, fontSize: kid ? size.geez : size.body }}>{title}</Text> : null}
      {After ? <After color={fg} size={kid ? 22 : 18} /> : null}
    </Pressable>
  );
}

export function Chip({ text, onPress, active, geez, icon: I }: { text: string; onPress?: () => void; active?: boolean; geez?: boolean; icon?: Icon }) {
  const { c, radius, fonts, size } = useTheme();
  return (
    <Pressable accessibilityRole={onPress ? "button" : undefined} onPress={onPress}
      style={{ minHeight: 40, justifyContent: "center", paddingHorizontal: 12, borderRadius: radius.pill,
        backgroundColor: active ? c.accent : c.accentSoft, flexDirection: "row", alignItems: "center", gap: 6 }}>
      {I ? <I color={active ? c.onAccent : c.accent} size={16} /> : null}
      <Text style={{ color: active ? c.onAccent : c.accent, fontFamily: geez ? fonts.geez : fonts.ui, fontSize: geez ? size.geez - 2 : size.body }}>{text}</Text>
    </Pressable>
  );
}

export function Pill({ text, tone = "warn", icon: I }: { text: string; tone?: "warn" | "ok" | "accent"; icon?: Icon }) {
  const { c, radius, size, fonts } = useTheme();
  const bg = { warn: c.warnSoft, ok: c.okSoft, accent: c.accentSoft }[tone];
  const fg = { warn: c.warn, ok: c.ok, accent: c.accent }[tone];
  return (
    <View style={{ alignSelf: "flex-start", backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2,
      flexDirection: "row", alignItems: "center", gap: 4 }}>
      {I ? <I color={fg} size={13} /> : null}
      <Text style={{ color: fg, fontSize: size.caption, fontFamily: fonts.ui }}>{text}</Text>
    </View>
  );
}

export function Row({ children, gap = 8, wrap, style }: { children: ReactNode; gap?: number; wrap?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: "row", alignItems: "center", gap, flexWrap: wrap ? "wrap" : "nowrap" }, style]}>{children}</View>;
}

/** 0–3 stars for a result (Lucide Star icons, filled for earned stars). */
export function Stars({ n, of = 3, size: sz = 28 }: { n: number; of?: number; size?: number }) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="image" accessibilityLabel={`${n} / ${of}`} style={{ flexDirection: "row", gap: 4, justifyContent: "center" }}>
      {Array.from({ length: of }, (_, i) => (
        <Star key={i} size={sz} color={i < n ? c.kidYellow : c.muted} fill={i < n ? c.kidYellow : "transparent"} />
      ))}
    </View>
  );
}
