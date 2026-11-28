import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { TextInput } from "react-native";
import { Body, Button, Card, Chip, Geez, Label, Row, Screen, Title } from "../src/components/ui";
import { searchLemmas, type LemmaRow } from "../src/db/content";
import { createList, getLists, getStats, kvGet, kvSet, toggleInList } from "../src/db/user";
import { useT } from "../src/i18n";
import { useTheme } from "../src/theme/tokens";

/**
 * Parent / teacher view behind a 4-digit PIN. The PIN keeps children out of this screen; it is a child lock,
 * not security (everything stays on this device).
 */
export default function Parent() {
  const db = useSQLiteContext();
  const t = useT();
  const { c, fonts, size, radius } = useTheme();
  const [saved, setSaved] = useState<string | null | undefined>(undefined);
  const [pin, setPin] = useState("");
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState(false);
  const [stats, setStats] = useState({ xp: 0, level: 1, streak: 0, games: 0, learned: 0 });
  const [lists, setLists] = useState<Awaited<ReturnType<typeof getLists>>>([]);
  const [listName, setListName] = useState("");
  const [listId, setListId] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<LemmaRow[]>([]);
  const [unlockAll, setUnlockAll] = useState(false);

  useEffect(() => { void kvGet("parent_pin").then(setSaved); }, []);
  useEffect(() => { if (open) { void getStats().then(setStats); void getLists().then(setLists); void kvGet("unlock_all").then((v) => setUnlockAll(v === "1")); } }, [open]);
  useEffect(() => { if (q.trim()) void searchLemmas(db, q, 8).then(setFound); }, [db, q]);

  const input = (value: string, onChange: (v: string) => void, label: string, secure = false, geez = false) => (
    <TextInput value={value} onChangeText={onChange} secureTextEntry={secure} keyboardType={secure ? "number-pad" : "default"}
      maxLength={secure ? 4 : undefined} placeholder={label} placeholderTextColor={c.muted} accessibilityLabel={label}
      style={{ minHeight: 52, borderWidth: 1, borderColor: c.line, borderRadius: radius.md, paddingHorizontal: 12, color: c.ink,
        backgroundColor: c.surface, fontFamily: geez ? fonts.geez : fonts.ui, fontSize: geez ? size.geez : size.body + 2 }} />
  );

  if (!open) {
    if (saved === undefined) return <Screen><Body muted>{t("common.loading")}</Body></Screen>;
    return (
      <Screen>
        <Title>{saved ? t("parent.enterPin") : t("parent.setPin")}</Title>
        {input(pin, (v) => { setPin(v.replace(/\D/g, "")); setErr(false); }, t("parent.enterPin"), true)}
        {err ? <Body style={{ color: c.bad }}>{t("parent.wrongPin")}</Body> : null}
        <Button title={t("common.next")} disabled={pin.length !== 4} onPress={async () => {
          if (!saved) { await kvSet("parent_pin", pin); setSaved(pin); setOpen(true); }
          else if (pin === saved) setOpen(true);
          else setErr(true);
        }} />
      </Screen>
    );
  }
  return (
    <Screen>
      <Card>
        <Title>{t("parent.progress")}</Title>
        <Body>{`${t("home.level", { n: stats.level })} · ${t("home.xp", { n: stats.xp })} · ${t("home.streak", { n: stats.streak })}`}</Body>
        <Body>{`${t("parent.gamesPlayed")}: ${stats.games}`}</Body>
        <Body>{`${t("parent.wordsLearned")}: ${stats.learned}`}</Body>
        <Chip text={t("learn.unlockAll")} active={unlockAll}
          onPress={() => { const v = !unlockAll; setUnlockAll(v); void kvSet("unlock_all", v ? "1" : "0"); }} />
      </Card>
      <Card>
        <Title>{t("parent.makeList")}</Title>
        <Row wrap>{lists.filter((l) => !l.is_favorites).map((l) => (
          <Chip key={l.id} text={`${l.name} (${l.n})`} active={listId === l.id} onPress={() => setListId(l.id)} />
        ))}</Row>
        {input(listName, setListName, t("parent.listName"))}
        <Button kind="ghost" title={t("lists.new")} disabled={!listName.trim()} onPress={async () => {
          setListId(await createList(listName)); setListName(""); setLists(await getLists());
        }} />
        {listId ? (
          <>
            <Label>{t("parent.addWord")}</Label>
            {input(q, setQ, t("dictionary.placeholderGez"), false, true)}
            {(q.trim() ? found : []).map((w) => (
              <Row key={w.id} style={{ justifyContent: "space-between" }}>
                <Geez text={w.headword_gez} translit={false} />
                <Button kind="ghost" title="+" accessibilityLabel={`${t("parent.addWord")} ${w.headword_gez}`}
                  onPress={async () => { await toggleInList(listId, w.id); setLists(await getLists()); }} />
              </Row>
            ))}
          </>
        ) : null}
      </Card>
    </Screen>
  );
}
