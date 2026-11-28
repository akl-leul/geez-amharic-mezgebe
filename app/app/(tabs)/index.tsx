import { Check, ChevronDown, ChevronRight, Flame, Lock } from "lucide-react-native";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Anbessie, type Outfit } from "../../src/components/Anbessie";
import { Body, Button, Card, Geez, Label, Pill, Row, Screen, Stars, Title } from "../../src/components/ui";
import { getCourse, getUnits, shortMeaning, wordOfDay, type LemmaRow } from "../../src/db/content";
import { getLessonProgress, getStats, kvGet } from "../../src/db/user";
import { useT } from "../../src/i18n";
import { useSettings } from "../../src/store/settings";
import { useTheme } from "../../src/theme/tokens";

type Course = Awaited<ReturnType<typeof getCourse>>;
type Units = Awaited<ReturnType<typeof getUnits>>;

/**
 * ተማር (Learn): the Ge'ez course as a path of units. A lesson opens when the one before it has at least
 * one star. Teachers can open everything from the parent/teacher page.
 */
export default function Learn() {
  const db = useSQLiteContext();
  const t = useT();
  const lang = useSettings((s) => s.lang);
  const { c, fonts, size, radius, touch } = useTheme();
  const [course, setCourse] = useState<Course>([]);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [stats, setStats] = useState({ xp: 0, level: 1, streak: 0, games: 0, learned: 0 });
  const [word, setWord] = useState<LemmaRow | null>(null);
  const [outfit, setOutfit] = useState<Outfit>("none");
  const [unlockAll, setUnlockAll] = useState(false);
  const [units, setUnits] = useState<Units>([]);
  const [openPart, setOpenPart] = useState<number | null>(null);

  useFocusEffect(useCallback(() => {
    void getCourse(db).then(setCourse);
    void getUnits(db).then(setUnits);
    void getLessonProgress().then(setProgress);
    void getStats().then(setStats);
    void wordOfDay(db).then(setWord);
    void kvGet("outfit").then((o) => setOutfit((o as Outfit) ?? "none"));
    void kvGet("unlock_all").then((v) => setUnlockAll(v === "1"));
  }, [db]));

  // a lesson is open if it is the first, or the previous lesson has a star
  const open = useMemo(() => {
    const o: Record<string, boolean> = {};
    course.forEach((l, i) => { o[l.slug] = unlockAll || i === 0 || (progress[course[i - 1].slug] ?? 0) > 0; });
    return o;
  }, [course, progress, unlockAll]);
  const next = course.find((l) => open[l.slug] && !progress[l.slug]);
  const done = course.filter((l) => progress[l.slug]).length;
  const parts = [...new Map(units.map((u) => [u.part, u])).values()];
  const partOf = (unit: number) => units.find((u) => u.unit === unit)?.part ?? 1;
  const shownPart = openPart ?? (next ? partOf(next.unit) : 1);

  return (
    <Screen>
      <Row style={{ justifyContent: "space-between" }}>
        <View style={{ flex: 1, gap: 6 }}>
          <Title>{t("learn.title")}</Title>
          <Body muted>{t("learn.subtitle")}</Body>
          <Row wrap>
            <Pill tone="accent" text={t("learn.progress", { n: done, of: course.length })} />
            <Pill tone="ok" text={t("home.xp", { n: stats.xp })} />
            {stats.streak ? <Pill icon={Flame} text={t("home.streak", { n: stats.streak })} /> : null}
          </Row>
        </View>
        <Anbessie size={90} outfit={outfit} mood="wave" />
      </Row>

      {next ? (
        <Card>
          <Label>{done ? t("learn.continue") : t("learn.start")}</Label>
          <Title>{lang === "en" ? next.title_en : next.title_am}</Title>
          <Body muted>{`${t("learn.unit", { n: next.unit })} · ${(lang === "en" ? units.find((u) => u.unit === next.unit)?.title_en : units.find((u) => u.unit === next.unit)?.title_am) ?? ""}`}</Body>
          <Button title={t("learn.open")} onPress={() => router.push({ pathname: "/learn/[slug]", params: { slug: next.slug } })} />
        </Card>
      ) : null}

      {parts.map((pt) => {
        const inPart = course.filter((l) => partOf(l.unit) === pt.part);
        const partDone = inPart.filter((l) => progress[l.slug]).length;
        const isOpen = shownPart === pt.part;
        return (
          <View key={pt.part} style={{ gap: 8 }}>
            <Pressable onPress={() => setOpenPart(isOpen ? 0 : pt.part)} accessibilityRole="button" accessibilityState={{ expanded: isOpen }}
              style={{ minHeight: touch.kid, borderRadius: radius.lg, padding: 12, backgroundColor: c.surfaceAlt, flexDirection: "row", alignItems: "center", gap: 10 }}>
              {isOpen ? <ChevronDown color={c.accent} size={22} /> : <ChevronRight color={c.accent} size={22} />}
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.uiBold, color: c.ink, fontSize: size.body + 2 }}>
                  {`${t("learn.part", { n: pt.part })} · ${lang === "en" ? pt.part_en : pt.part_am}`}
                </Text>
                <Text style={{ fontFamily: fonts.ui, color: c.muted, fontSize: size.caption }}>
                  {t("learn.partProgress", { n: partDone, of: inPart.length, units: units.filter((u) => u.part === pt.part).length })}
                </Text>
              </View>
            </Pressable>
            {isOpen ? units.filter((u) => u.part === pt.part).map((u) => {
              const ls = course.filter((l) => l.unit === u.unit);
              return (
                <View key={u.unit} style={{ gap: 8, paddingLeft: 4 }}>
                  <Label>{`${t("learn.unit", { n: u.unit })} · ${lang === "en" ? u.title_en : u.title_am}`}</Label>
                  {!ls.length ? <Body muted>{t("learn.comingSoon")}</Body> : null}
                  {ls.map((l) => {
                    const stars = progress[l.slug] ?? 0;
                    const lOpen = open[l.slug];
                    return (
                      <Pressable key={l.slug} disabled={!lOpen} onPress={() => router.push({ pathname: "/learn/[slug]", params: { slug: l.slug } })} accessibilityRole="button"
                        accessibilityState={{ disabled: !lOpen }}
                        accessibilityLabel={`${lang === "en" ? l.title_en : l.title_am}${lOpen ? "" : ", " + t("learn.locked")}`}
                        style={({ pressed }) => ({ minHeight: touch.kid, borderRadius: radius.lg, padding: 12, flexDirection: "row", alignItems: "center", gap: 12,
                          backgroundColor: stars ? c.okSoft : lOpen ? c.surface : c.surfaceAlt, borderWidth: 1,
                          borderColor: next?.slug === l.slug ? c.accent : c.line, opacity: pressed ? 0.85 : lOpen ? 1 : 0.6 })}>
                        <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center",
                          backgroundColor: stars ? c.ok : lOpen ? c.accent : c.line }}>
                          {stars ? <Check color="#FFFFFF" size={20} /> : lOpen ? <Text style={{ color: "#FFFFFF", fontFamily: fonts.uiBold }}>{String(l.order)}</Text> : <Lock color="#FFFFFF" size={18} />}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontFamily: fonts.uiBold, fontSize: size.body + 1, color: c.ink }}>{lang === "en" ? l.title_en : l.title_am}</Text>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                            {stars ? <Stars n={stars} size={14} /> : (
                              <Text style={{ fontFamily: fonts.ui, fontSize: size.caption, color: c.muted }}>{lOpen ? t("learn.ready") : t("learn.locked")}</Text>
                            )}
                            {l.status !== "approved" ? <Text style={{ fontFamily: fonts.ui, fontSize: size.caption, color: c.muted }}>{`·  ${t("learn.draft")}`}</Text> : null}
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              );
            }) : null}
          </View>
        );
      })}

      {word ? (
        <Card>
          <Label>{t("home.wordOfDay")}</Label>
          <Geez text={word.headword_gez} size="geezLarge" />
          <Body>{word.kid_meaning_am ?? shortMeaning(word.meaning_am, 8)}</Body>
          <Button kind="ghost" title={t("home.openWord")} onPress={() => router.push(`/word/${word.id}`)} />
        </Card>
      ) : null}
    </Screen>
  );
}
