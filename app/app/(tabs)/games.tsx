import { ArrowLeftRight, ArrowUpDown, Award, Flame, Layers, Lock, PenLine, Puzzle, Timer } from "lucide-react-native";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Anbessie, OUTFITS, type Outfit } from "../../src/components/Anbessie";
import { Body, Chip, Icon, Label, Pill, Row, Screen, Title } from "../../src/components/ui";
import { getBadges, getStats, kvGet, kvSet, XP_PER_LEVEL } from "../../src/db/user";
import { GAME_LIST } from "../../src/games/Games";
import { useT } from "../../src/i18n";
import { useTheme } from "../../src/theme/tokens";

const COLORS = ["kidBlue", "kidGreen", "kidPink", "kidYellow", "kidBlue", "kidGreen", "kidPink"] as const;
const ICONS: (Icon | "ሀ")[] = ["ሀ", ArrowLeftRight, Timer, Layers, Puzzle, ArrowUpDown, PenLine];
/** Yellow tiles are too light for white text: use dark ink there (readability for young readers). */
const tileInk = (k: (typeof COLORS)[number]) => (k === "kidYellow" ? "#2A1E00" : "#FFFFFF");

/** Kids' zone (ages 7–14): big targets, little reading, no ads, no purchases. */
export default function Games() {
  const t = useT();
  const { c, fonts, radius, size, touch } = useTheme();
  const [stats, setStats] = useState({ xp: 0, level: 1, streak: 0, games: 0, learned: 0 });
  const [badges, setBadges] = useState<string[]>([]);
  const [outfit, setOutfit] = useState<Outfit>("none");
  useFocusEffect(useCallback(() => {
    void getStats().then(setStats);
    void getBadges().then(setBadges);
    void kvGet("outfit").then((o) => setOutfit((o as Outfit) ?? "none"));
  }, []));
  const levelPct = ((stats.xp % XP_PER_LEVEL) / XP_PER_LEVEL) * 100;
  return (
    <Screen>
      <Anbessie size={150} outfit={outfit} mood="wave" say={t("games.hello")} />
      <Row wrap style={{ justifyContent: "center" }}>
        <Pill tone="accent" text={t("home.level", { n: stats.level })} />
        <Pill tone="gold" text={t("home.xp", { n: stats.xp })} />
        {stats.streak ? <Pill tone="warn" icon={Flame} text={t("home.streak", { n: stats.streak })} /> : null}
      </Row>
      <View style={{ height: 12, backgroundColor: c.line, borderRadius: radius.pill, overflow: "hidden" }}
        accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(levelPct) }}>
        <View style={{ height: "100%", width: `${levelPct}%`, backgroundColor: c.accent, borderRadius: radius.pill }} />
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {GAME_LIST.map((g, i) => (
          <Pressable key={g} onPress={() => router.push({ pathname: "/kids/[game]", params: { game: g } })} accessibilityRole="button"
            accessibilityLabel={`${t(`games.${g}`)}. ${t(`games.${g}Desc`)}`}
            style={({ pressed }) => ({ flexBasis: "46%", flexGrow: 1, minHeight: touch.kid * 2, borderRadius: radius.lg, padding: 16,
              backgroundColor: c[COLORS[i]], opacity: pressed ? 0.85 : 1, gap: 6, justifyContent: "space-between",
              shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.12, shadowRadius: 6, elevation: 3 })}>
            {(() => { const I = ICONS[i]; return I === "ሀ" ? <Text style={{ fontSize: 36, color: tileInk(COLORS[i]), fontFamily: fonts.geez }}>ሀ</Text> : <I color={tileInk(COLORS[i])} size={36} />; })()}
            <Text style={{ fontSize: size.geez, color: tileInk(COLORS[i]), fontFamily: fonts.uiBold }}>{t(`games.${g}`)}</Text>
            <Text style={{ fontSize: size.caption + 1, color: tileInk(COLORS[i]), fontFamily: fonts.ui, opacity: 0.95 }}>{t(`games.${g}Desc`)}</Text>
          </Pressable>
        ))}
      </View>

      <Label>{t("games.outfits")}</Label>
      <Row wrap>
        {OUTFITS.map((o) => {
          const open = stats.level >= o.level;
          return <Chip key={o.id} icon={open ? undefined : Lock} text={open ? t(`outfit.${o.id}`) : t("games.unlockAt", { n: o.level })} active={outfit === o.id}
            onPress={open ? () => { setOutfit(o.id); void kvSet("outfit", o.id); } : undefined} />;
        })}
      </Row>

      <Label>{t("games.badges")}</Label>
      {badges.length ? <Row wrap>{badges.map((b) => <Pill key={b} tone="ok" icon={Award} text={t(`badge.${b}`)} />)}</Row> : <Body muted>—</Body>}

      <Pressable onPress={() => router.push("/parent")} accessibilityRole="button"
        style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Lock color={c.muted} size={18} />
        <Title style={{ fontSize: size.body, color: c.muted }}>{t("games.parent")}</Title>
      </Pressable>
    </Screen>
  );
}
