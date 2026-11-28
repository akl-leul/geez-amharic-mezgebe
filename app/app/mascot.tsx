import { Stack } from "expo-router";
import { useState } from "react";
import { Anbessie, OUTFITS, type Mood, type Outfit } from "../src/components/Anbessie";
import { Body, Chip, Label, Row, Screen } from "../src/components/ui";
import { useT } from "../src/i18n";

const MOODS: Mood[] = ["idle", "wave", "happy", "cheer", "celebrate", "think", "sad", "sleep"];

/** Mascot preview: every mood and outfit, for review (reached from the parent/teacher page). */
export default function MascotPreview() {
  const t = useT();
  const [mood, setMood] = useState<Mood>("wave");
  const [outfit, setOutfit] = useState<Outfit>("none");
  const [run, setRun] = useState(0);
  const [xp, setXp] = useState(0);
  const [combo, setCombo] = useState(0);
  return (
    <Screen>
      <Stack.Screen options={{ title: t("mascot.title") }} />
      <Anbessie key={`${mood}${run}`} size={220} mood={mood} outfit={outfit} say={t(`mascot.say.${mood}`)} xp={xp || undefined} combo={combo || undefined} />
      <Label>{t("mascot.moods")}</Label>
      <Row wrap>{MOODS.map((m) => <Chip key={m} text={t(`mascot.mood.${m}`)} active={mood === m} onPress={() => { setMood(m); setRun(run + 1); }} />)}</Row>
      <Label>{t("mascot.outfits")}</Label>
      <Row wrap>{OUTFITS.map((o) => <Chip key={o.id} text={t(`outfit.${o.id}`)} active={outfit === o.id} onPress={() => setOutfit(o.id)} />)}</Row>
      <Label>{t("mascot.game")}</Label>
      <Row wrap>
        <Chip text="+10 XP" onPress={() => { setXp(10); setRun(run + 1); }} />
        <Chip text={`${t("mascot.combo")} ×${combo + 1}`} onPress={() => setCombo(combo + 1)} />
        <Chip text={t("mascot.reset")} onPress={() => { setXp(0); setCombo(0); }} />
      </Row>
      <Body muted>{t("mascot.note")}</Body>
    </Screen>
  );
}
