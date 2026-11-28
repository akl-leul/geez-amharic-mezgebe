/** Shared frame for every game: progress, Anbessie's reactions, the result screen with stars and XP. */
import { useFeedback } from "../feedback/feedback";
import { Award } from "lucide-react-native";
import { router } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { Anbessie, type Mood , Outfit } from "../components/Anbessie";
import { Body, Button, Pill, Row, Screen, Stars } from "../components/ui";
import { addXp, kvGet } from "../db/user";
import { useT } from "../i18n";
import { useTheme } from "../theme/tokens";

export function useOutfit(): Outfit {
  const [o, setO] = useState<Outfit>("none");
  useEffect(() => { void kvGet("outfit").then((v) => setO((v as Outfit) ?? "none")); }, []);
  return o;
}

export function starsFor(score: number, total: number) {
  const r = total ? score / total : 0;
  return r >= 0.9 ? 3 : r >= 0.6 ? 2 : r > 0 ? 1 : 0;
}

/** Big kid-sized answer button (min 56dp). state: undefined | "right" | "wrong" after answering. */
export function Choice({ text, onPress, state, geez = true, disabled }: { text: string; onPress: () => void; state?: "right" | "wrong"; geez?: boolean; disabled?: boolean }) {
  const { c, fonts, size, radius, touch } = useTheme();
  const bg = state === "right" ? c.okSoft : state === "wrong" ? c.badSoft : c.surface;
  const border = state === "right" ? c.ok : state === "wrong" ? c.bad : c.line;
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={text}
      style={({ pressed }) => ({ minHeight: touch.kid + 8, minWidth: 140, flexGrow: 1, flexBasis: "45%", borderRadius: radius.lg,
        backgroundColor: pressed ? c.accentSoft : bg, borderWidth: 2, borderColor: border, alignItems: "center", justifyContent: "center", padding: 10 })}>
      <Text style={{ fontFamily: geez ? fonts.geez : fonts.ui, fontSize: geez ? size.geezLarge : size.geez, color: c.ink }}>{text}</Text>
    </Pressable>
  );
}

export function GameShell({ game, step, total, mood, say, children, done, score, combo }: {
  game: string; step: number; total: number; mood: Mood; say?: string; children: ReactNode; done: boolean; score: number; combo?: number;
}) {
  const t = useT();
  const { c, radius } = useTheme();
  const outfit = useOutfit();
  const [rewarded, setRewarded] = useState<{ xp: number; badges: string[] } | null>(null);
  const stars = starsFor(score, total);
  const feedback = useFeedback();
  useEffect(() => { if (done) feedback(stars >= 2 ? "celebrate" : "correct"); }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (done && !rewarded) {
      const xp = score * 10 + stars * 5;
      void addXp(xp, game, score, stars).then((badges) => setRewarded({ xp, badges }));
    }
  }, [done, game, rewarded, score, stars]);

  if (done) {
    return (
      <Screen>
        <Anbessie mood={stars >= 2 ? "celebrate" : "happy"} outfit={outfit} size={150} say={t("games.finished")} xp={rewarded?.xp} />
        <Stars n={stars} size={40} />
        <Body style={{ textAlign: "center" }}>{`${t("games.score")}: ${score} / ${total}${rewarded ? ` · +${rewarded.xp} XP` : ""}`}</Body>
        {rewarded?.badges.length ? <Row wrap style={{ justifyContent: "center" }}>{rewarded.badges.map((b) => <Pill key={b} tone="ok" icon={Award} text={t(`badge.${b}`)} />)}</Row> : null}
        <Row style={{ justifyContent: "center" }}>
          <Button kid title={t("games.playAgain")} onPress={() => router.replace({ pathname: "/kids/[game]", params: { game, r: String(Date.now()) } })} />
          <Button kid kind="ghost" title={t("common.back")} onPress={() => router.back()} />
        </Row>
      </Screen>
    );
  }
  return (
    <Screen>
      <View style={{ height: 10, backgroundColor: c.line, borderRadius: radius.pill, overflow: "hidden" }}
        accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: step }}>
        <View style={{ height: "100%", width: `${(100 * step) / Math.max(1, total)}%`, backgroundColor: c.kidGreen }} />
      </View>
      <Anbessie mood={mood} outfit={outfit} size={110} say={say} xp={mood === "cheer" ? 10 : undefined} combo={combo} />
      {children}
    </Screen>
  );
}
