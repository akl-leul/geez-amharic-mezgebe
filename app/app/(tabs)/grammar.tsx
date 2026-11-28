import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { TextInput } from "react-native";
import { ConjugationTable } from "../../src/components/ConjugationTable";
import { FidelChart } from "../../src/components/FidelChart";
import { Button, Card, Chip, Geez, Row, Screen, Title } from "../../src/components/ui";
import { getLexicon } from "../../src/db/content";
import { isStrongEntry, searchKey, type LexEntry } from "../../src/engine";
import { useT } from "../../src/i18n";
import { useTheme } from "../../src/theme/tokens";

/** The four GRAMMAR.md example verbs: Dillmann headwords for I,1 (two patterns), I,2, I,3. */
const EXAMPLES = ["ቀተለ", "ገብረ", "ቀደሰ", "ባረከ"];

/** ማጣቀሻ (Reference): the full fidel chart, the verb conjugator and links to reading and settings. */
export default function Grammar() {
  const db = useSQLiteContext();
  const t = useT();
  const { c, fonts, size, radius } = useTheme();
  const [verbs, setVerbs] = useState<LexEntry[]>([]);
  const [q, setQ] = useState("ቀተለ");
  const [sel, setSel] = useState<LexEntry | null>(null);

  useEffect(() => {
    void getLexicon(db).then((lex) => {
      const strong = lex.entries.filter((e) => e.verbType && isStrongEntry(e));
      setVerbs(strong);
      setSel(strong.find((e) => e.headword === "ቀተለ") ?? strong[0] ?? null);
    });
  }, [db]);
  const key = searchKey(q);
  const matches = q ? verbs.filter((v) => searchKey(v.headword).startsWith(key)).slice(0, 12) : [];

  return (
    <Screen>
      <Card>
        <Title>{t("grammar.conjugator")}</Title>
        <Row wrap>{EXAMPLES.map((e) => <Chip key={e} geez text={e} active={sel?.headword === e}
          onPress={() => { setQ(e); setSel(verbs.find((v) => v.headword === e) ?? null); }} />)}</Row>
        <TextInput value={q} onChangeText={setQ} placeholder={t("grammar.pickVerb")} placeholderTextColor={c.muted}
          accessibilityLabel={t("grammar.pickVerb")}
          style={{ minHeight: 48, borderWidth: 1, borderColor: c.line, borderRadius: radius.md, paddingHorizontal: 12,
            fontFamily: fonts.geez, fontSize: size.geez, color: c.ink, backgroundColor: c.surface }} />
        <Row wrap>{matches.map((m) => <Chip key={m.id} geez text={m.headword} active={sel?.id === m.id} onPress={() => setSel(m)} />)}</Row>
        {sel ? (<><Geez text={sel.headword} size="geezLarge" /><ConjugationTable entry={sel} /></>) : null}
      </Card>

      <Card>
        <Title>{t("grammar.fidel")}</Title>
        <FidelChart />
      </Card>

      <Card>
        <Title>{t("reference.title")}</Title>
        <Button kind="ghost" title={t("reference.psalms")} onPress={() => router.push("/psalms/1")} />
        <Button kind="ghost" title={t("reference.lists")} onPress={() => router.push("/lists")} />
        <Button kind="ghost" title={t("reference.settings")} onPress={() => router.push("/settings")} />
        <Button kind="ghost" title={t("about.open")} onPress={() => router.push("/about")} />
        <Button kind="ghost" title={t("reference.parent")} onPress={() => router.push("/parent")} />
      </Card>
    </Screen>
  );
}
