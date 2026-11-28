import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Body, Button, Card, Label, Pill, Row, Screen } from "../../src/components/ui";
import { getLexicon, getPsalm, getSources } from "../../src/db/content";
import { checkBadges, setReading } from "../../src/db/user";
import { analyze, tokenize, transliterate, type Lexicon } from "../../src/engine";
import { useT } from "../../src/i18n";
import { useSettings } from "../../src/store/settings";
import { useTheme } from "../../src/theme/tokens";

/** Psalm reader (Ethiopic/LXX numbering) with tap-to-translate on every word. */
export default function PsalmReader() {
  const { n } = useLocalSearchParams<{ n: string }>();
  const ch = Math.min(151, Math.max(1, Number(n) || 1));
  const db = useSQLiteContext();
  const t = useT();
  const { c, fonts, size, radius } = useTheme();
  const showTr = useSettings((s) => s.showTranslit);
  const [verses, setVerses] = useState<Awaited<ReturnType<typeof getPsalm>>>([]);
  const [lex, setLex] = useState<Lexicon | null>(null);
  const [pick, setPick] = useState<{ ch: number; w: string } | null>(null);
  const picked = pick && pick.ch === ch ? pick.w : null;   // a word picked in another psalm is not shown here
  const setPicked = (w: string) => setPick({ ch, w });
  const [notice, setNotice] = useState<string>("");

  useEffect(() => {
    void getPsalm(db, ch).then(setVerses);
    void getLexicon(db).then(setLex);
    void setReading("PSA", ch).then(checkBadges);
    void getSources(db).then((s) => setNotice(s.filter((x) => x.id !== "betamasaheft_dillmann").map((x) => x.attribution ?? x.name).join("\n\n")));
  }, [db, ch]);

  const a = picked && lex ? analyze(picked, lex)[0] : null;
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: t("reader.psalm", { n: ch }) }} />
      <Screen>
        <Row style={{ justifyContent: "space-between" }}>
          <Button kind="ghost" title="" icon={ChevronLeft} accessibilityLabel={t("reader.psalm", { n: ch - 1 })} disabled={ch <= 1} onPress={() => router.replace(`/psalms/${ch - 1}`)} />
          <Body muted>{t("reader.tapHint")}</Body>
          <Button kind="ghost" title="" icon={ChevronRight} accessibilityLabel={t("reader.psalm", { n: ch + 1 })} disabled={ch >= 151} onPress={() => router.replace(`/psalms/${ch + 1}`)} />
        </Row>
        {verses.map((v) => (
          <View key={v.id} style={{ gap: 4 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", gap: 4 }}>
              <Text style={{ color: c.accent, fontFamily: fonts.uiBold, fontSize: size.caption }}>{v.verse}</Text>
              {tokenize(v.text_gez).map((w, i) => (
                <Pressable key={i} onPress={() => setPicked(w)} accessibilityRole="button" accessibilityLabel={w}
                  style={{ borderRadius: radius.sm, backgroundColor: picked === w ? c.accentSoft : "transparent", paddingHorizontal: 2 }}>
                  <Text style={{ fontFamily: fonts.geez, fontSize: size.geez, color: c.ink, lineHeight: size.geez * 1.5 }}>{w}</Text>
                </Pressable>
              ))}
            </View>
            {showTr ? <Text style={{ color: c.muted, fontSize: size.caption, fontStyle: "italic" }}>{transliterate(v.text_gez)}</Text> : null}
            {v.am ? <Body>{v.am}</Body> : null}
            {v.am && !v.reviewed ? <Pill text={t("common.ocrUnreviewed")} /> : null}
          </View>
        ))}
        <Card>
          <Label>{t("reader.notice")}</Label>
          <Body muted>{notice}</Body>
        </Card>
      </Screen>
      {picked ? (
        <Pressable onPress={() => a && router.push(`/word/${a.lemma.id}`)} accessibilityRole="button"
          style={{ position: "absolute", left: 12, right: 12, bottom: 12, backgroundColor: c.surface, borderRadius: radius.lg,
            borderWidth: 1, borderColor: c.line, padding: 14, gap: 4, elevation: 4 }}>
          <Text style={{ fontFamily: fonts.geez, fontSize: size.geezLarge, color: c.ink }}>{picked}</Text>
          {a ? (
            <>
              <Text style={{ fontFamily: fonts.geez, fontSize: size.geez, color: c.accent }}>{a.lemma.headword}</Text>
              <Body>{a.lemma.gloss ? `${a.lemma.glossLang === "la" ? t("common.latin") + ": " : ""}${a.lemma.gloss}` : ""}</Body>
              <Row gap={4}><Body muted>{t("home.openWord")}</Body><ChevronRight color={c.muted} size={16} /></Row>
            </>
          ) : <Body muted>{t("translate.unknownWord")}</Body>}
        </Pressable>
      ) : null}
    </View>
  );
}
