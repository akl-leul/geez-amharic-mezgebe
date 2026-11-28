import { Star } from "lucide-react-native";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { Pressable, TextInput } from "react-native";
import { Body, Button, Card, Chip, Geez, Label, Row, Screen } from "../src/components/ui";
import { getLemma, type LemmaRow } from "../src/db/content";
import { createList, getLists, listItems } from "../src/db/user";
import { useT } from "../src/i18n";
import { useTheme } from "../src/theme/tokens";

/** Favourites and custom word lists ("words from my ውዳሴ ማርያም class"). */
export default function Lists() {
  const db = useSQLiteContext();
  const t = useT();
  const { c, radius, fonts } = useTheme();
  const [lists, setLists] = useState<Awaited<ReturnType<typeof getLists>>>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [words, setWords] = useState<LemmaRow[]>([]);
  const [name, setName] = useState("");

  const load = useCallback(async () => {
    const l = await getLists();
    setLists(l);
    const id = sel ?? l[0]?.id ?? null;
    setSel(id);
    if (id) {
      const items = await listItems(id);
      setWords((await Promise.all(items.map((i) => getLemma(db, i.lemma_id)))).filter((x): x is LemmaRow => !!x));
    }
  }, [db, sel]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  return (
    <Screen>
      <Row wrap>{lists.map((l) => (
        <Chip key={l.id} icon={l.is_favorites ? Star : undefined} text={`${l.is_favorites ? t("lists.favorites") : l.name} (${l.n})`} active={sel === l.id} onPress={() => setSel(l.id)} />
      ))}</Row>
      <Card>
        <Label>{t("lists.new")}</Label>
        <TextInput value={name} onChangeText={setName} placeholder={t("parent.listName")} placeholderTextColor={c.muted}
          accessibilityLabel={t("parent.listName")}
          style={{ minHeight: 48, borderWidth: 1, borderColor: c.line, borderRadius: radius.md, paddingHorizontal: 12, color: c.ink, fontFamily: fonts.ui }} />
        <Button title={t("common.save")} disabled={!name.trim()} onPress={async () => { setSel(await createList(name)); setName(""); void load(); }} />
      </Card>
      {!words.length ? <Body muted>{t("lists.empty")}</Body> : null}
      {words.map((w) => (
        <Pressable key={w.id} onPress={() => router.push(`/word/${w.id}`)} accessibilityRole="button">
          <Card><Geez text={w.headword_gez} /><Body muted>{w.meaning_am ?? w.gloss_la ?? ""}</Body></Card>
        </Pressable>
      ))}
    </Screen>
  );
}
