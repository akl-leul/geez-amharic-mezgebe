import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { FidelKeyboard } from "../../src/components/FidelKeyboard";
import { Body, Card, Chip, Geez, Label, Pill, Row, Screen } from "../../src/components/ui";
import { searchAmharic, searchLemmas, type LemmaRow } from "../../src/db/content";
import { addHistory, getHistory } from "../../src/db/user";
import { useT } from "../../src/i18n";
import { useTheme } from "../../src/theme/tokens";

type Dir = "gez" | "am";

export default function Dictionary() {
  const db = useSQLiteContext();
  const t = useT();
  const { c, fonts, size, radius } = useTheme();
  const [q, setQ] = useState("");
  const [dir, setDir] = useState<Dir>("gez");
  const [kb, setKb] = useState(false);
  const [rows, setRows] = useState<LemmaRow[]>([]);
  const [verses, setVerses] = useState<Awaited<ReturnType<typeof searchAmharic>>["verses"]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const seq = useRef(0);

  useFocusEffect(useCallback(() => { void getHistory().then(setHistory); }, []));

  // results appear as you type; a sequence number drops stale responses
  useEffect(() => {
    const n = ++seq.current;
    const h = setTimeout(async () => {
      if (!q.trim()) { setRows([]); setVerses([]); return; }
      if (dir === "gez") {
        const r = await searchLemmas(db, q);
        if (n === seq.current) { setRows(r); setVerses([]); }
      } else {
        const r = await searchAmharic(db, q);
        if (n === seq.current) { setRows(r.lemmas); setVerses(r.verses); }
      }
    }, 120);
    return () => clearTimeout(h);
  }, [q, dir, db]);

  const open = (id: number) => { void addHistory(q); router.push(`/word/${id}`); };

  return (
    <Screen>
      <Row>
        <Chip text={t("dictionary.dirGezAm")} active={dir === "gez"} onPress={() => setDir("gez")} />
        <Chip text={t("dictionary.dirAmGez")} active={dir === "am"} onPress={() => setDir("am")} />
      </Row>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput value={q} onChangeText={setQ} autoCorrect={false} autoCapitalize="none"
          placeholder={dir === "gez" ? t("dictionary.placeholderGez") : t("dictionary.placeholderAm")}
          placeholderTextColor={c.muted} accessibilityLabel={t("common.search")}
          style={{ flex: 1, minHeight: 52, borderRadius: radius.md, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface,
            color: c.ink, fontFamily: fonts.geez, fontSize: size.geez, paddingHorizontal: 12 }} />
        <Pressable onPress={() => setKb(!kb)} accessibilityRole="button" accessibilityLabel={t("common.keyboard")}
          style={{ width: 52, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: kb ? c.accent : c.accentSoft }}>
          <Text style={{ fontFamily: fonts.geez, fontSize: 22, color: kb ? c.onAccent : c.accent }}>ሀ</Text>
        </Pressable>
      </View>
      {kb ? <FidelKeyboard onKey={(s) => setQ(q + s)} onBackspace={() => setQ(Array.from(q).slice(0, -1).join(""))} /> : null}
      {dir === "am" ? <Body muted>{t("dictionary.amNote")}</Body> : null}

      {!q && history.length ? (
        <View style={{ gap: 8 }}>
          <Label>{t("dictionary.history")}</Label>
          <Row wrap>{history.map((h) => <Chip key={h} text={h} geez onPress={() => setQ(h)} />)}</Row>
        </View>
      ) : null}

      {q && !rows.length && !verses.length ? <Body muted>{t("common.noResults")}</Body> : null}

      {rows.map((r) => (
        <Pressable key={r.id} onPress={() => open(r.id)} accessibilityRole="button">
          <Card>
            <Row style={{ justifyContent: "space-between" }}>
              <Geez text={r.headword_gez} />
              <Pill tone="accent" text={t(`pos.${r.pos ?? "unknown"}`)} />
            </Row>
            <Body numberOfLines={2} muted={!r.meaning_am}>
              {r.kid_meaning_am ?? r.meaning_am ?? r.meaning_en ?? (r.gloss_la ? `${t("common.latin")}: ${r.gloss_la}` : "")}
            </Body>
          </Card>
        </Pressable>
      ))}

      {verses.length ? <Label>{t("dictionary.versesFound")}</Label> : null}
      {verses.map((v) => (
        <Pressable key={v.id} onPress={() => router.push(`/psalms/${v.chapter}`)} accessibilityRole="button">
          <Card>
            <Pill tone="accent" text={`${t("reader.psalm", { n: v.chapter })}:${v.verse}`} />
            <Geez text={v.text_gez} translit={false} />
            <Body>{v.am}</Body>
            {!v.reviewed ? <Pill text={t("common.ocrUnreviewed")} /> : null}
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}
