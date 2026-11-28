import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { Switch } from "react-native";
import { Body, Card, Chip, Label, Row, Screen, Title } from "../src/components/ui";
import { getMeta, getSources, SCHEMA_VERSION, type SourceRow } from "../src/db/content";
import { hasAmharicVoice } from "../src/feedback/feedback";
import { useT } from "../src/i18n";
import { useSettings } from "../src/store/settings";
import { useTheme } from "../src/theme/tokens";

export default function Settings() {
  const [amVoice, setAmVoice] = useState<boolean | null>(null);
  useEffect(() => { void hasAmharicVoice().then(setAmVoice); }, []);
  const db = useSQLiteContext();
  const t = useT();
  const { c } = useTheme();
  const s = useSettings();
  const [sources, setSources] = useState<SourceRow[]>([]);
  const [meta, setMeta] = useState<Record<string, string>>({});
  useEffect(() => {
    void getSources(db).then(setSources);
    void getMeta(db).then((m) => setMeta(Object.fromEntries(m.map((r) => [r.key, r.value]))));
  }, [db]);
  const sw = (label: string, value: boolean, key: "showTranslit" | "highContrast" | "sound" | "voice") => (
    <Row style={{ justifyContent: "space-between", minHeight: 48 }}>
      <Body>{label}</Body>
      <Switch accessibilityLabel={label} value={value} onValueChange={(v) => s.set({ [key]: v })} trackColor={{ true: c.accent }} />
    </Row>
  );
  return (
    <Screen>
      <Card>
        <Label>{t("settings.uiLanguage")}</Label>
        <Row><Chip text="አማርኛ" active={s.lang === "am"} onPress={() => s.set({ lang: "am" })} />
          <Chip text="English" active={s.lang === "en"} onPress={() => s.set({ lang: "en" })} /></Row>
        {sw(t("settings.showTranslit"), s.showTranslit, "showTranslit")}
        {sw(t("settings.highContrast"), s.highContrast, "highContrast")}
        {sw(t("settings.sound"), s.sound, "sound")}
        {sw(t("settings.voice"), s.voice, "voice")}
        {s.voice && amVoice === false && s.lang === "am" ? <Body muted>{t("settings.noAmharicVoice")}</Body> : null}
        <Label>{t("settings.fontSize")}</Label>
        <Row>{[0.9, 1, 1.15, 1.3].map((f) => <Chip key={f} text={`${Math.round(f * 100)}%`} active={s.fontScale === f} onPress={() => s.set({ fontScale: f })} />)}</Row>
      </Card>
      <Card>
        <Title>{t("settings.credits")}</Title>
        {sources.map((x) => (
          <Body key={x.id}>{x.attribution ?? `${x.name} (${x.license})`}</Body>
        ))}
        <Body muted>{t("settings.collectionNotice")}</Body>
        <Body muted>{t("settings.fontCredit")}</Body>
      </Card>
      <Card>
        <Label>{t("settings.dbVersion")}</Label>
        <Body muted>{t("settings.schemaLine", { v: meta.version ?? "?", s: meta.schema_version ?? "?", e: SCHEMA_VERSION, d: meta.built_at ?? "" })}</Body>
      </Card>
    </Screen>
  );
}
