import { Check, Star } from "lucide-react-native";
import * as WebBrowser from "expo-web-browser";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { ConjugationTable } from "../../src/components/ConjugationTable";
import { Body, Button, Card, Chip, Geez, Label, Pill, Row, Screen, Title } from "../../src/components/ui";
import {
  getExamples, getForms, getLemma, getLemmaSources, getRootFamily, getSenses,
  type LemmaRow, type SenseRow, type SourceRow,
  verseLabel,
} from "../../src/db/content";
import { favoritesListId, isInList, toggleInList } from "../../src/db/user";
import { nounForms, parseStemLabels, type NounForm } from "../../src/engine";
import { useT } from "../../src/i18n";
import { useSettings } from "../../src/store/settings";
import { useTheme } from "../../src/theme/tokens";

type Examples = Awaited<ReturnType<typeof getExamples>>;

/** A filled star for "saved" (Lucide Star with a fill). */
const StarFilled = ({ color, size }: { color?: string; size?: number }) => <Star color={color} size={size} fill={color} />;

export default function Word() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const t = useT();
  const lang = useSettings((s) => s.lang);
  const [w, setW] = useState<LemmaRow | null>(null);
  const [senses, setSenses] = useState<SenseRow[]>([]);
  const [forms, setForms] = useState<{ form_gez: string; number: string | null }[]>([]);
  const [fam, setFam] = useState<Awaited<ReturnType<typeof getRootFamily>>>({ root: null, members: [] });
  const [ex, setEx] = useState<Examples>([]);
  const [srcs, setSrcs] = useState<(SourceRow & { ref: string | null })[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const n = Number(id);
    void (async () => {
      const lemma = await getLemma(db, n);
      setW(lemma);
      if (!lemma) return;
      setSenses(await getSenses(db, n));
      setForms(await getForms(db, n));
      setFam(await getRootFamily(db, lemma));
      setEx(await getExamples(db, n));
      setSrcs(await getLemmaSources(db, n));
      setSaved(await isInList(await favoritesListId(), n));
    })();
  }, [db, id]);

  if (!w) return <Screen><Body muted>{t("common.loading")}</Body></Screen>;
  const rootHead = fam.root?.headword_gez ?? null;
  const meaning = w.kid_meaning_am ?? w.meaning_am;
  const nf = w.pos === "noun" ? nounForms(w.headword_gez) : {};

  return (
    <Screen>
      <Stack.Screen options={{ title: w.headword_gez }} />
      {/* top layer: big word, simple meaning, save */}
      <Card style={{ alignItems: "flex-start" }}>
        <Row style={{ justifyContent: "space-between", alignSelf: "stretch" }}>
          <Geez text={w.headword_gez} size="display" translit selectable />
          <Button kind={saved ? "ok" : "ghost"} icon={saved ? StarFilled : Star} title={saved ? t("word.saved") : t("word.save")}
            onPress={async () => setSaved(await toggleInList(await favoritesListId(), w.id))} />
        </Row>
        <Row wrap>
          <Pill tone="accent" text={t(`pos.${w.pos ?? "unknown"}`)} />
          {w.gender ? <Pill tone="accent" text={t(`gender.${w.gender}`)} /> : null}
          {w.homograph ? <Pill text={`${t("word.homograph")} ${w.homograph}`} /> : null}
        </Row>
        <Body muted={!meaning}>{meaning ?? t("word.noAmharicYet")}</Body>
        {(w.kid_meaning_am ? w.kid_meaning_source : w.meaning_am ? w.meaning_am_source : null)
          ? <Body muted>{t("word.meaningFrom", { who: t(`sourceShort.${w.kid_meaning_am ? w.kid_meaning_source : w.meaning_am_source}`) })}</Body> : null}
        {w.kid_meaning_am && w.meaning_am ? <Body muted>{`${t("sourceShort.kidane_wold")}፦ ${w.meaning_am}`}</Body> : null}
        {w.xref_gez ? <Row><Body muted>{t("word.seeAlso")}:</Body><Chip geez text={w.xref_gez} onPress={() => router.push({ pathname: "/(tabs)/dictionary" })} /></Row> : null}
      </Card>

      <Section title={t("word.meanings")} open>
        <Label>{t("word.meaningLatin")}</Label>
        {senses.map((s) => (
          <View key={s.id} style={{ gap: 2 }}>
            <Row><Pill tone="accent" text={s.sense_n ?? "•"} /><Body style={{ flex: 1 }}>{s.definition_am ?? s.definition_en ?? s.definition_la ?? ""}</Body></Row>
            {s.citations_json ? <Body muted>{(JSON.parse(s.citations_json) as string[]).slice(0, 6).join(" · ")}</Body> : null}
          </View>
        ))}
      </Section>

      {fam.members.length > 1 ? (
        <Section title={`${t("word.root")}: ${rootHead ?? ""}`} open>
          <Label>{t("word.family")}</Label>
          <Row wrap>
            {fam.members.filter((m) => m.id !== w.id).map((m) => (
              <Chip key={m.id} geez text={m.headword_gez} onPress={() => router.push(`/word/${m.id}`)} />
            ))}
          </Row>
        </Section>
      ) : null}

      <Section title={t("word.grammar")}>
        {w.verb_type ? <Body>{`${t("word.verbStems")}: ${parseStemLabels(w.verb_type).map((l) => `${l.label} ${t(`stem.${l.stem}`)}`).join(", ")}`}</Body> : null}
        {forms.filter((f) => f.number === "plural").length ? (
          <Row wrap><Body muted>{t("word.plural")}:</Body>{forms.filter((f) => f.number === "plural").map((f) => <Geez key={f.form_gez} text={f.form_gez} translit={false} />)}</Row>
        ) : null}
        {Object.keys(nf).length ? (
          <>
            <Label>{t("word.nounForms")}</Label>
            <Row wrap>{(Object.entries(nf) as [NounForm, string][]).map(([k, v]) => (
              <View key={k} style={{ minWidth: 92 }}><Geez text={v} size="body" translit={false} /><Body muted>{t(`nounForm.${k}`)}</Body></View>
            ))}</Row>
          </>
        ) : null}
      </Section>

      {w.verb_type ? (
        <Section title={t("word.conjugation")} open>
          <ConjugationTable entry={{ id: w.id, headword: w.headword_gez, pos: w.pos, verbType: w.verb_type, rootHeadword: rootHead }} />
        </Section>
      ) : null}

      {ex.length ? (
        <Section title={t("word.examples")} open>
          {ex.map((e) => (
            <Pressable key={e.id} onPress={() => { if (e.book === "PSA") router.push(`/psalms/${e.chapter}`); }} accessibilityRole="button"
              style={{ gap: 4, paddingVertical: 6 }}>
              <Row wrap>
                <Pill tone="accent" text={verseLabel(t, e)} />
                {e.verified ? <Pill tone="ok" icon={Check} text={t("word.verified")} /> : null}
              </Row>
              <Geez text={e.text_gez} translit={false} />
              {e.am ? <Body>{e.am}</Body> : null}
              {lang === "en" && e.en ? <Body muted>{e.en}</Body> : null}
              {e.am && !e.reviewed ? <Pill text={t("common.ocrUnreviewed")} /> : null}
              {e.am && e.source_id === "age_dataset" ? <Pill text={t("common.datasetUnchecked")} /> : null}
              {e.source_id === "myob" ? <Pill text={t("common.ocrUnreviewed")} /> : null}
            </Pressable>
          ))}
        </Section>
      ) : null}

      <Section title={t("common.sources")}>
        {srcs.map((s) => (
          <View key={s.id + (s.ref ?? "")} style={{ gap: 4 }}>
            <Body>{s.attribution ?? s.name}</Body>
            {s.id === "betamasaheft_dillmann" && s.ref ? (
              <Button kind="ghost" title={t("word.openSource")} onPress={() => WebBrowser.openBrowserAsync(`https://betamasaheft.eu/Dillmann/lemma/${s.ref}`)} />
            ) : null}
          </View>
        ))}
      </Section>
    </Screen>
  );
}

function Section({ title, children, open: initial = false }: { title: string; children: ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(initial);
  const { c, fonts, size } = useTheme();
  return (
    <Card>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }}
        style={{ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Title style={{ fontSize: size.body + 2 }}>{title}</Title>
        <Text style={{ color: c.muted, fontFamily: fonts.ui, fontSize: 18 }}>{open ? "−" : "+"}</Text>
      </Pressable>
      {open ? children : null}
    </Card>
  );
}
