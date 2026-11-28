import { Award, ChevronRight } from "lucide-react-native";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Anbessie, type Mood } from "../../src/components/Anbessie";
import { LessonBody } from "../../src/components/LessonBody";
import { useFeedback } from "../../src/feedback/feedback";
import { Body, Button, Chip, Geez, Pill, Row, Screen, Stars, Title } from "../../src/components/ui";
import { getCourse, getLesson, getLexicon, type LessonRow } from "../../src/db/content";
import { completeLesson } from "../../src/db/user";
import type { Lexicon } from "../../src/engine";
import { Choice, starsFor, useOutfit } from "../../src/games/GameShell";
import { buildLessonQuestions, type Question } from "../../src/learn/exercises";
import { useT } from "../../src/i18n";
import { useSettings } from "../../src/store/settings";
import { useTheme } from "../../src/theme/tokens";

type Phase = "read" | "practice" | "done";

export default function LessonScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const db = useSQLiteContext();
  const t = useT();
  const lang = useSettings((s) => s.lang);
  const { c, radius } = useTheme();
  const outfit = useOutfit();
  const [level, setLevel] = useState<"simple" | "detailed">("simple");
  const [lesson, setLesson] = useState<LessonRow | null>(null);
  const [lex, setLex] = useState<Lexicon | null>(null);
  const [phase, setPhase] = useState<Phase>("read");
  const [qs, setQs] = useState<Question[]>([]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [mood, setMood] = useState<Mood>("think");
  const [combo, setCombo] = useState(0);
  const feedback = useFeedback();
  const [nextSlug, setNextSlug] = useState<string | null>(null);
  const [reward, setReward] = useState<string[] | null>(null);

  useEffect(() => { void getLesson(db, slug, level).then(setLesson); }, [db, slug, level]);
  useEffect(() => { void getLexicon(db).then(setLex); }, [db]);
  useEffect(() => {
    void getCourse(db).then((cs) => { const k = cs.findIndex((x) => x.slug === slug); setNextSlug(cs[k + 1]?.slug ?? null); });
  }, [db, slug]);

  const startPractice = async () => {
    if (!lesson || !lex) return;
    const specs = JSON.parse(lesson.exercises_json ?? "[]");
    const built = await buildLessonQuestions(db, lex, specs, t);
    setQs(built); setI(0); setScore(0); setPicked(null); setMood("think"); setCombo(0); setReward(null);
    setPhase(built.length ? "practice" : "done");
  };
  const answer = (o: string) => {
    if (picked) return;
    const q = qs[i];
    const ok = o === q.answer;
    setPicked(o); setMood(ok ? "cheer" : "sad"); setCombo((n) => (ok ? n + 1 : 0));
    feedback(!ok ? "wrong" : combo + 1 >= 3 ? "combo" : "correct");
    const newScore = score + (ok ? 1 : 0);
    if (ok) setScore(newScore);
    setTimeout(() => {
      setPicked(null); setMood("think");
      if (i + 1 >= qs.length) {
        setPhase("done");
        feedback(starsFor(newScore, qs.length) >= 2 ? "celebrate" : "correct");
        void completeLesson(slug, starsFor(newScore, qs.length), newScore).then(setReward);
      } else setI(i + 1);
    }, 1000);
  };

  if (!lesson) return <Screen><Body muted>{t("common.loading")}</Body></Screen>;
  const title = lang === "en" ? lesson.title_en : lesson.title_am;
  const body = lang === "en" && lesson.body_md_en ? lesson.body_md_en : lesson.body_md_am;

  if (phase === "practice" && qs[i]) {
    const q = qs[i];
    return (
      <Screen>
        <Stack.Screen options={{ title }} />
        <View style={{ height: 10, backgroundColor: c.line, borderRadius: radius.pill, overflow: "hidden" }}
          accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: qs.length, now: i }}>
          <View style={{ height: "100%", width: `${(100 * i) / qs.length}%`, backgroundColor: c.kidGreen }} />
        </View>
        <Anbessie mood={mood} outfit={outfit} size={100} xp={mood === "cheer" ? 10 : undefined} combo={combo} say={picked ? (picked === q.answer ? t("games.correct") : t("learn.wrongShow", { a: q.answer })) : undefined} />
        <Title style={{ textAlign: "center" }}>{t(q.ask, q.askParams)}</Title>
        <View style={{ alignItems: "center" }}>
          {q.promptGeez ? <Geez text={q.prompt} size={q.prompt.length > 14 ? "geez" : "display"} translit={false} /> : <Title style={{ fontSize: 40 }}>{q.prompt}</Title>}
        </View>
        <Row wrap>
          {q.options.map((o) => (
            <Choice key={o} text={o} geez={q.optionsGeez} disabled={!!picked}
              state={picked ? (o === q.answer ? "right" : o === picked ? "wrong" : undefined) : undefined}
              onPress={() => answer(o)} />
          ))}
        </Row>
      </Screen>
    );
  }

  if (phase === "done") {
    const stars = starsFor(score, qs.length);
    return (
      <Screen>
        <Stack.Screen options={{ title }} />
        <Anbessie mood={stars >= 2 ? "celebrate" : stars === 1 ? "happy" : "sad"} outfit={outfit} size={150}
          say={stars >= 2 ? t("learn.great") : t("learn.again")} />
        <Stars n={stars} size={40} />
        <Body style={{ textAlign: "center" }}>{`${t("games.score")}: ${score} / ${qs.length}`}</Body>
        {reward?.length ? <Row wrap style={{ justifyContent: "center" }}>{reward.map((b) => <Pill key={b} tone="ok" icon={Award} text={t(`badge.${b}`)} />)}</Row> : null}
        <Row style={{ justifyContent: "center" }} wrap>
          {nextSlug && stars > 0 ? <Button kid title={t("learn.next")} onPress={() => router.replace({ pathname: "/learn/[slug]", params: { slug: nextSlug } })} /> : null}
          <Button kid kind="ghost" title={t("learn.retry")} onPress={startPractice} />
          <Button kid kind="ghost" title={t("learn.backToLesson")} onPress={() => setPhase("read")} />
        </Row>
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title }} />
      <Row wrap>
        <Chip text={t("learn.simple")} active={level === "simple"} onPress={() => setLevel("simple")} />
        <Chip text={t("learn.detailed")} active={level === "detailed"} onPress={() => setLevel("detailed")} />
        {lesson.status !== "approved" ? <Pill text={t("learn.draftLong")} /> : null}
      </Row>
      <LessonBody md={body} lex={lex} />
      <Button kid title={t("learn.practice")} iconAfter={ChevronRight} onPress={startPractice} disabled={!lex} />
    </Screen>
  );
}
