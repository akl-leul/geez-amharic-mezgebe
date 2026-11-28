import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { X } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Anbessie } from "../../src/components/Anbessie";
import { FidelKeyboard } from "../../src/components/FidelKeyboard";
import { Body, Card, Chip, Geez, Label, Pill, Row, Screen } from "../../src/components/ui";
import { defaultLemmas, searchAmharic, searchLemmas, type LemmaRow } from "../../src/db/content";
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
  const [defaultWords, setDefaultWords] = useState<LemmaRow[]>([]);
  const [verses, setVerses] = useState<Awaited<ReturnType<typeof searchAmharic>>["verses"]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [totalWords, setTotalWords] = useState<number | null>(null);
  const seq = useRef(0);

  // Load default words and total count initially
  useEffect(() => {
    void defaultLemmas(db, 50).then(setDefaultWords);
    void db.getFirstAsync<{ c: number }>("SELECT COUNT(*) AS c FROM lemmas").then((res) => {
      if (res?.c) setTotalWords(res.c);
    });
  }, [db]);

  // When focused, load history and refresh default list; when leaving or switching tabs, clear search
  useFocusEffect(
    useCallback(() => {
      void getHistory().then(setHistory);
      void defaultLemmas(db, 50).then(setDefaultWords);
      return () => {
        setQ("");
        setKb(false);
      };
    }, [db])
  );

  // results appear as you type with 150ms debounce; a sequence number drops stale responses
  useEffect(() => {
    const n = ++seq.current;
    const trimmed = q.trim();
    const h = setTimeout(async () => {
      if (!trimmed) {
        if (n === seq.current) {
          setRows([]);
          setVerses([]);
        }
        return;
      }
      if (dir === "gez") {
        const r = await searchLemmas(db, trimmed, 30);
        if (n === seq.current) { setRows(r); setVerses([]); }
      } else {
        const r = await searchAmharic(db, trimmed, 30);
        if (n === seq.current) { setRows(r.lemmas); setVerses(r.verses); }
      }
    }, 150);
    return () => clearTimeout(h);
  }, [q, dir, db]);

  const open = (id: number) => {
    if (q.trim()) void addHistory(q.trim());
    router.push(`/word/${id}`);
  };

  const isSearching = q.trim().length > 0;
  const displayRows = isSearching ? rows : defaultWords;

  return (
    <Screen>
      <Row>
        <Chip text={t("dictionary.dirGezAm")} active={dir === "gez"} onPress={() => setDir("gez")} />
        <Chip text={t("dictionary.dirAmGez")} active={dir === "am"} onPress={() => setDir("am")} />
      </Row>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <View style={{ flex: 1, position: "relative", justifyContent: "center" }}>
          <TextInput
            value={q}
            onChangeText={setQ}
            autoCorrect={false}
            autoCapitalize="none"
            placeholder={dir === "gez" ? t("dictionary.placeholderGez") : t("dictionary.placeholderAm")}
            placeholderTextColor={c.muted}
            accessibilityLabel={t("common.search")}
            style={{
              minHeight: 54,
              borderRadius: radius.pill,
              borderWidth: 1.5,
              borderColor: c.line,
              backgroundColor: c.surface,
              color: c.ink,
              fontFamily: fonts.geez,
              fontSize: size.geez,
              paddingLeft: 18,
              paddingRight: q ? 44 : 18,
            }}
          />
          {q ? (
            <Pressable
              onPress={() => setQ("")}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              style={{
                position: "absolute",
                right: 12,
                width: 28,
                height: 28,
                borderRadius: 14,
                backgroundColor: c.line,
                alignItems: "center",
                justifyContent: "center",
              }}>
              <X size={16} color={c.ink} />
            </Pressable>
          ) : null}
        </View>
        <Pressable
          onPress={() => setKb(!kb)}
          accessibilityRole="button"
          accessibilityLabel={t("common.keyboard")}
          style={{
            width: 54,
            height: 54,
            borderRadius: radius.pill,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: kb ? c.accent : c.accentSoft,
            borderWidth: 1.5,
            borderColor: c.accent,
          }}>
          <Text style={{ fontFamily: fonts.geez, fontSize: 24, color: kb ? c.onAccent : c.accent }}>ሀ</Text>
        </Pressable>
      </View>
      {kb ? <FidelKeyboard onKey={(s) => setQ(q + s)} onBackspace={() => setQ(Array.from(q).slice(0, -1).join(""))} /> : null}
      {dir === "am" ? <Body muted>{t("dictionary.amNote")}</Body> : null}

      {!isSearching && history.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Label>{t("dictionary.history")}</Label>
          <Row wrap>{history.map((h) => <Chip key={h} text={h} geez onPress={() => setQ(h)} />)}</Row>
        </View>
      ) : null}

      {!isSearching ? (
        <View style={{ marginVertical: 2, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Label>{dir === "gez" ? "የተመረጡ ቃላት • Words" : "የአማርኛ ቃላት • Words"}</Label>
          {totalWords ? <Pill tone="accent" text={`${totalWords.toLocaleString()} ቃላት`} /> : null}
        </View>
      ) : null}

      {isSearching && !rows.length && !verses.length ? (
        <View style={{ alignItems: "center", paddingVertical: 20 }}>
          <Anbessie size={110} mood="sad" say={t("common.noResults")} />
        </View>
      ) : null}

      {displayRows.map((r) => (
        <Pressable key={r.id} onPress={() => open(r.id)} accessibilityRole="button">
          <Card style={{ borderColor: r.kid_meaning_am ? c.accent : c.line }}>
            <Row style={{ justifyContent: "space-between" }}>
              <Geez text={r.headword_gez} />
              <Row>
                {r.kid_meaning_am ? <Pill tone="gold" text="ለልጆች" /> : null}
                <Pill tone="accent" text={t(`pos.${r.pos ?? "unknown"}`)} />
              </Row>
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
