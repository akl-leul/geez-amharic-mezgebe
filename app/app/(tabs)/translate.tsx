import { Camera } from "lucide-react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, TextInput } from "react-native";
import { FidelKeyboard } from "../../src/components/FidelKeyboard";
import { Interlinear } from "../../src/components/Interlinear";
import { Body, Button, Card, Geez, Label, Pill, Row, Screen } from "../../src/components/ui";
import { getLexicon, matchVerse, verseLabel } from "../../src/db/content";
import { approximateAmharic, type Lexicon } from "../../src/engine";
import { useT } from "../../src/i18n";
import { useTheme } from "../../src/theme/tokens";

/**
 * Offline translation, in the brief's order:
 *  1. exact / near match in the verse corpus (with its Amharic translation and reference);
 *  2. word-by-word interlinear analysis (grammar engine + dictionary);
 *  3. an approximate Amharic sentence, word by word from the dictionary meanings (engine/approximate.ts);
 *  4. AI fallback is optional and off by default (not built yet).
 */
export default function Translate() {
  const db = useSQLiteContext();
  const t = useT();
  const { c, fonts, size, radius } = useTheme();
  // text handed over by the camera scan: fill the box and translate at once
  const { text: scanned } = useLocalSearchParams<{ text?: string }>();
  const [text, setText] = useState(scanned ?? "");
  const [submitted, setSubmitted] = useState(scanned ?? "");
  const [lastScan, setLastScan] = useState(scanned);
  if (scanned && scanned !== lastScan) { setLastScan(scanned); setText(scanned); setSubmitted(scanned); }
  const [kb, setKb] = useState(false);
  const [lex, setLex] = useState<Lexicon | null>(null);
  const [match, setMatch] = useState<Awaited<ReturnType<typeof matchVerse>>>(null);

  useEffect(() => { void getLexicon(db).then(setLex); }, [db]);
  const approx = useMemo(() => (submitted && lex ? approximateAmharic(submitted, lex) : null), [submitted, lex]);
  useEffect(() => { if (submitted) void matchVerse(db, submitted).then(setMatch); }, [db, submitted]);

  return (
    <Screen>
      <TextInput value={text} onChangeText={setText} multiline placeholder={t("translate.placeholder")} placeholderTextColor={c.muted}
        accessibilityLabel={t("translate.placeholder")}
        style={{ minHeight: 110, borderRadius: radius.md, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, color: c.ink,
          fontFamily: fonts.geez, fontSize: size.geez, padding: 12, textAlignVertical: "top" }} />
      <Row wrap>
        <Button title={t("translate.translate")} onPress={() => setSubmitted(text)} disabled={!text.trim() || !lex} />
        <Pressable onPress={() => setKb(!kb)} accessibilityRole="button" accessibilityLabel={t("common.keyboard")}
          style={{ minHeight: 48, paddingHorizontal: 14, borderRadius: radius.md, justifyContent: "center", backgroundColor: kb ? c.accent : c.accentSoft }}>
          <Text style={{ fontFamily: fonts.geez, fontSize: 20, color: kb ? c.onAccent : c.accent }}>ሀ ፊደል</Text>
        </Pressable>
        <Button kind="ghost" icon={Camera} title={t("translate.scan")} onPress={() => router.push("/scan")} />
      </Row>
      {kb ? <FidelKeyboard onKey={(s) => setText(text + s)} onBackspace={() => setText(Array.from(text).slice(0, -1).join(""))} /> : null}

      {submitted && match ? (
        <Card>
          <Row wrap><Label>{t("translate.exactMatch")}</Label><Pill tone="accent" text={verseLabel(t, match)} /></Row>
          <Geez text={match.text_gez} translit={false} />
          {match.am ? <><Label>{t("translate.amharic")}</Label><Body>{match.am}</Body></> : null}
          {match.am && !match.reviewed ? <Pill text={t("common.ocrUnreviewed")} /> : null}
          {match.book === "PSA" ? <Button kind="ghost" title={t("word.readVerse")} onPress={() => router.push(`/psalms/${match.chapter}`)} /> : null}
        </Card>
      ) : null}

      {submitted && lex ? (
        <Card>
          <Label>{t("translate.interlinear")}</Label>
          <Interlinear text={submitted} lex={lex} />
        </Card>
      ) : null}

      {approx ? (
        <Card>
          <Label>{t("translate.approx")}</Label>
          <Body style={{ fontSize: size.body + 3, lineHeight: (size.body + 3) * 1.6 }}>{approx.text}</Body>
          <Body muted>{t("translate.approxKnown", { n: approx.known, of: approx.words.length })}</Body>
          <Body muted>{t("translate.approxNote")}</Body>
        </Card>
      ) : null}
    </Screen>
  );
}
