/** The seven games of the kids' area (Phase 4). */
import { useFeedback } from "../feedback/feedback";
import { RotateCcw, Timer } from "lucide-react-native";
import { useSQLiteContext, type SQLiteDatabase } from "expo-sqlite";
import { useCallback, useEffect, useState } from "react";
import { PanResponder, Pressable, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Body, Button, Geez, Row, Title } from "../components/ui";
import { dueCards, ensureCard, gradeCard } from "../db/user";
import { compose, conjugate, radicalsFrom, transliterate, type Person, type StemClass, type VerbType } from "../engine";
import { useT } from "../i18n";
import { useTheme } from "../theme/tokens";
import { easyWords, frequentVerbs, pick, rootQuestion, shortVerses, shuffle, translitOptions, type Verse, type Word } from "./data";
import { Choice, GameShell } from "./GameShell";
import type { Mood } from "../components/Anbessie";

/** Round bookkeeping shared by the question games. */
function useRounds(total: number) {
  const t = useT();
  const [step, setStep] = useState(0);
  const [score, setScore] = useState(0);
  const [mood, setMood] = useState<Mood>("think");
  const [combo, setCombo] = useState(0);
  const feedback = useFeedback();
  const [say, setSay] = useState<string | undefined>(undefined);
  const [locked, setLocked] = useState(false);
  const answer = (correct: boolean, after?: () => void) => {
    if (locked) return;
    setLocked(true);
    setMood(correct ? "cheer" : "sad");
    feedback(!correct ? "wrong" : combo + 1 >= 3 ? "combo" : "correct");
    setCombo((n) => (correct ? n + 1 : 0));
    setSay(correct ? t("games.correct") : t("games.wrong"));
    if (correct) setScore((s) => s + 1);
    setTimeout(() => { setStep((s) => s + 1); setMood("think"); setSay(undefined); setLocked(false); after?.(); }, 1100);
  };
  return { step, score, mood, say, locked, answer, combo, done: step >= total };
}

/* ---------- 1. ፊደል ጉዞ: Fidel Journey (vowel orders + tracing) ---------- */
const randomOrder = () => Math.floor(Math.random() * 7);
const JOURNEY_ROWS = [0, 1, 3, 5, 6, 8, 12, 14, 18, 21, 25, 27, 29, 30, 33, 41];
export function FidelJourney() {
  const t = useT();
  const total = 8;
  const r = useRounds(total);
  const [row] = useState(() => pick(JOURNEY_ROWS));
  const [q, setQ] = useState(() => ({ order: randomOrder(), picked: null as number | null }));
  const [tracing, setTracing] = useState(false);
  const ch = compose(row, q.order)!;
  const next = () => setQ({ order: randomOrder(), picked: null });
  // rounds alternate: pick the letter of order N, then trace it
  if (tracing) {
    return (
      <GameShell game="fidel" step={r.step} total={total} mood={r.mood} combo={r.combo} say={r.say ?? t("games.traceHint")} done={r.done} score={r.score}>
        <TraceBoard letter={ch} onDone={() => { setTracing(false); r.answer(true, next); }} />
      </GameShell>
    );
  }
  return (
    <GameShell game="fidel" step={r.step} total={total} mood={r.mood} combo={r.combo} say={r.say ?? t("games.pickOrder", { n: q.order + 1 })} done={r.done} score={r.score}>
      <Row wrap style={{ justifyContent: "center" }}>
        {Array.from({ length: 7 }, (_, o) => compose(row, o)!).map((c, o) => (
          <Choice key={o} text={c} disabled={r.locked}
            state={q.picked === o ? (o === q.order ? "right" : "wrong") : undefined}
            onPress={() => { setQ({ ...q, picked: o }); if (o === q.order) setTracing(true); else r.answer(false, next); }} />
        ))}
      </Row>
    </GameShell>
  );
}

/** Drawing state for the tracing board: SVG path strings plus how much "ink" has been laid down. */
class Tracer {
  ink = 0;
  private cur = "";
  private last: [number, number] | null = null;
  readonly responder;
  constructor(setPaths: (fn: (p: string[]) => string[]) => void) {
    this.responder = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => {
        const { locationX: x, locationY: y } = e.nativeEvent;
        this.cur = `M${x.toFixed(1)} ${y.toFixed(1)}`;
        this.last = [x, y];
        const d = this.cur;
        setPaths((p) => [...p, d]);
      },
      onPanResponderMove: (e) => {
        const { locationX: x, locationY: y } = e.nativeEvent;
        if (this.last) this.ink += Math.hypot(x - this.last[0], y - this.last[1]);
        this.last = [x, y];
        this.cur += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
        const d = this.cur;
        setPaths((p) => [...p.slice(0, -1), d]);
      },
    });
  }
  reset() { this.ink = 0; this.cur = ""; this.last = null; }
}

/** Finger tracing over a large guide letter. Completes after enough ink; stroke accuracy is not scored yet. */
function TraceBoard({ letter, onDone }: { letter: string; onDone: () => void }) {
  const { c, fonts, radius } = useTheme();
  const t = useT();
  const [paths, setPaths] = useState<string[]>([]);
  const SIZE = 260;
  const [tracer] = useState(() => new Tracer(setPaths));
  return (
    <View style={{ alignItems: "center", gap: 12 }}>
      <View {...tracer.responder.panHandlers} style={{ width: SIZE, height: SIZE, borderRadius: radius.lg, backgroundColor: c.surface, borderWidth: 2, borderColor: c.line }}>
        <Text style={{ position: "absolute", width: SIZE, textAlign: "center", top: 10, fontFamily: fonts.geez, fontSize: 190, color: c.line }}>{letter}</Text>
        <Svg width={SIZE} height={SIZE} style={{ position: "absolute" }}>
          {paths.map((d, i) => <Path key={i} d={d} stroke={c.kidBlue} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
        </Svg>
      </View>
      <Row>
        <Button kid kind="ghost" title="" icon={RotateCcw} accessibilityLabel={t("games.again")} onPress={() => { setPaths([]); tracer.reset(); }} />
        <Button kid title={t("games.check")} onPress={() => { if (tracer.ink > SIZE * 1.2) onDone(); }} />
      </Row>
    </View>
  );
}

/* ---------- 2. ቃል አዛምድ: Match (word ↔ reading; ↔ meaning once kid meanings exist) ---------- */
export function MatchGame() {
  const db = useSQLiteContext();
  const t = useT();
  const total = 3;                                     // three boards of four pairs
  const r = useRounds(total);
  const [pairs, setPairs] = useState<Word[]>([]);
  const [left, setLeft] = useState<number | null>(null);
  const [solved, setSolved] = useState<Set<number>>(new Set());
  const [wrong, setWrong] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [rightOrder, setRightOrder] = useState<Word[]>([]);
  const load = useCallback(() => {
    void easyWords(db, 4).then((w) => { setPairs(w); setRightOrder(shuffle(w)); setSolved(new Set()); setLeft(null); setMistakes(0); });
  }, [db]);
  useEffect(load, [load, r.step]);
  const label = (w: Word) => w.meaning ?? transliterate(w.headword);
  return (
    <GameShell game="match" step={r.step} total={total} mood={r.mood} combo={r.combo} say={r.say} done={r.done} score={r.score}>
      <Row style={{ alignItems: "stretch" }}>
        <View style={{ flex: 1, gap: 8 }}>
          {pairs.map((w) => <Choice key={w.id} text={w.headword} disabled={solved.has(w.id)}
            state={solved.has(w.id) ? "right" : left === w.id ? undefined : undefined} onPress={() => setLeft(w.id)} />)}
        </View>
        <View style={{ flex: 1, gap: 8 }}>
          {rightOrder.map((w) => <Choice key={w.id} geez={!!w.meaning} text={label(w)} disabled={solved.has(w.id) || left === null}
            state={solved.has(w.id) ? "right" : wrong === w.id ? "wrong" : undefined}
            onPress={() => {
              if (left === w.id) {
                const s = new Set(solved).add(w.id); setSolved(s); setLeft(null);
                if (s.size === pairs.length) r.answer(mistakes === 0);
              } else { setWrong(w.id); setMistakes((m) => m + 1); setTimeout(() => setWrong(null), 600); }
            }} />)}
        </View>
      </Row>
      <Body muted style={{ textAlign: "center" }}>{t("games.matchDesc")}</Body>
    </GameShell>
  );
}

/* ---------- 3. ፈጣን ምርጫ: Quick Quiz (timer; orders, readings, root families) ---------- */
interface Q { prompt: string; promptGeez: boolean; title: string; options: string[]; answer: string; optionsGeez: boolean }

async function buildQuizQuestion(db: SQLiteDatabase, kind: number, t: (k: string, p?: Record<string, string | number>) => string): Promise<Q | null> {
  if (kind === 0) {
    const row = pick(JOURNEY_ROWS), o = randomOrder();
    const answer = String(o + 1);
    const options = [...shuffle(["1", "2", "3", "4", "5", "6", "7"].filter((x) => x !== answer)).slice(0, 3), answer].sort();
    return { prompt: compose(row, o)!, promptGeez: true, title: t("games.whichOrder"), answer, options, optionsGeez: false };
  }
  if (kind === 1) {
    const words = await easyWords(db, 8);
    const w = words[0];
    return { prompt: w.headword, promptGeez: true, title: t("games.whichTranslit"), answer: transliterate(w.headword), options: translitOptions(w.headword, words), optionsGeez: false };
  }
  const rq = await rootQuestion(db);
  return rq ? { prompt: rq.prompt, promptGeez: true, title: t("games.sameRoot", { w: rq.prompt }), answer: rq.answer, options: rq.options, optionsGeez: true } : null;
}
export function QuizGame() {
  const db = useSQLiteContext();
  const t = useT();
  const total = 10;
  const r = useRounds(total);
  const [q, setQ] = useState<Q | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [time, setTime] = useState(90);
  useEffect(() => {
    if (r.done) return;
    const h = setInterval(() => setTime((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(h);
  }, [r.done]);
  useEffect(() => {
    if (r.done) return;
    let live = true;
    void buildQuizQuestion(db, r.step % 3, t).then((nq) => { if (live && nq) setQ(nq); });
    return () => { live = false; };
  }, [db, r.done, r.step, t]);
  const over = r.done || time === 0;
  return (
    <GameShell game="quiz" step={r.step} total={total} mood={r.mood} combo={r.combo} say={r.say} done={over} score={r.score}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
        <Timer size={16} color="#718096" />
        <Body style={{ textAlign: "center" }}>{`${t("games.timeLeft")}: ${time}s`}</Body>
      </View>
      {q ? (
        <>
          <Title style={{ textAlign: "center" }}>{q.title}</Title>
          <View style={{ alignItems: "center" }}><Geez text={q.prompt} size="display" translit={false} /></View>
          <Row wrap>
            {q.options.map((o) => <Choice key={o} text={o} geez={q.optionsGeez} disabled={r.locked}
              state={picked === o ? (o === q.answer ? "right" : "wrong") : picked && o === q.answer ? "right" : undefined}
              onPress={() => { setPicked(o); r.answer(o === q.answer, () => setPicked(null)); }} />)}
          </Row>
        </>
      ) : null}
    </GameShell>
  );
}

/* ---------- 4. ፍላሽ ካርድ: Flashcards with SM-2 ---------- */
export function CardsGame() {
  const db = useSQLiteContext();
  const t = useT();
  const [cards, setCards] = useState<{ lemma_id: number }[]>([]);
  const [i, setI] = useState(0);
  const [back, setBack] = useState(false);
  const [word, setWord] = useState<{ headword_gez: string; gloss: string | null; am: string | null } | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    void (async () => {
      let due = await dueCards(15);
      if (!due.length) {                       // first time: start with common words (and any saved favourites)
        for (const w of await easyWords(db, 10)) await ensureCard(w.id);
        due = await dueCards(15);
      }
      setCards(due); setLoaded(true);
    })();
  }, [db]);
  useEffect(() => {
    const c = cards[i];
    if (!c) return;
    void db.getFirstAsync<{ headword_gez: string; gloss: string | null; am: string | null }>(
      `SELECT headword_gez, COALESCE(kid_meaning_am, meaning_am) AS am,
       (SELECT definition_la FROM senses WHERE lemma_id = lemmas.id AND definition_la IS NOT NULL ORDER BY "order" LIMIT 1) AS gloss
       FROM lemmas WHERE id = ?`, [c.lemma_id]).then(setWord);
  }, [cards, db, i]);
  const done = loaded && i >= cards.length;
  const grade = (g: 0 | 3 | 4 | 5) => { void gradeCard(cards[i].lemma_id, g); setBack(false); setI(i + 1); };
  return (
    <GameShell game="cards" step={i} total={cards.length} mood="happy" say={loaded && !cards.length ? t("games.noCards") : t("games.dueCards", { n: Math.max(0, cards.length - i) })}
      done={done} score={i}>
      {word ? (
        <Pressable onPress={() => setBack(true)} accessibilityRole="button" accessibilityLabel={t("games.showAnswer")}
          style={{ minHeight: 220, alignItems: "center", justifyContent: "center", gap: 10 }}>
          <Geez text={word.headword_gez} size="display" translit={back} />
          {back ? <Body style={{ textAlign: "center" }}>{word.am ?? (word.gloss ? `${t("common.latin")}: ${word.gloss}` : "")}</Body>
            : <Body muted>{t("games.showAnswer")}</Body>}
        </Pressable>
      ) : null}
      {back ? (
        <Row wrap style={{ justifyContent: "center" }}>
          <Button kid kind="bad" title={t("games.again")} onPress={() => grade(0)} />
          <Button kid kind="ghost" title={t("games.hard")} onPress={() => grade(3)} />
          <Button kid title={t("games.good")} onPress={() => grade(4)} />
          <Button kid kind="ok" title={t("games.easy")} onPress={() => grade(5)} />
        </Row>
      ) : null}
    </GameShell>
  );
}

/* ---------- 5. ቃሉን ገንባ: Build the word (grammar through play, from the engine) ---------- */
const BUILD_TARGETS: { mood: "perfect" | "imperfect"; person: Person }[] = [
  { mood: "perfect", person: "3fs" }, { mood: "perfect", person: "1cs" }, { mood: "perfect", person: "3mp" }, { mood: "perfect", person: "2ms" },
  { mood: "imperfect", person: "3ms" }, { mood: "imperfect", person: "1cs" }, { mood: "imperfect", person: "1cp" }, { mood: "imperfect", person: "3fs" },
];
const PERFECT_ENDINGS = ["ት", "ከ", "ኪ", "ኩ", "ክሙ", "ነ"];
const IMPF_PREFIXES = ["ይ", "ት", "እ", "ን"];
export function BuildGame() {
  const db = useSQLiteContext();
  const t = useT();
  const total = 6;
  const r = useRounds(total);
  const [round, setRound] = useState<{ verb: string; answer: string; parts: [string[], string[]]; target: (typeof BUILD_TARGETS)[number] } | null>(null);
  const [sel, setSel] = useState<[string | null, string | null]>([null, null]);
  useEffect(() => {
    if (r.done) return;
    void frequentVerbs(db).then((verbs) => {
      for (let k = 0; k < 40; k++) {
        const v = pick(verbs);
        const lab = v.verbType.split(" ")[0].split(",");
        const stem = lab[0] as StemClass, type = Number(lab[1]) as VerbType;
        const rad = radicalsFrom(v.headword, stem);
        if (!rad) continue;
        const p = conjugate({ headword: v.headword, radicals: rad, stem, type });
        const target = pick(BUILD_TARGETS);
        const form = p?.[target.mood][target.person];
        if (!form) continue;
        // split into two tiles: perfect = stem + ending; imperfect = prefix + stem
        const cs = Array.from(form);
        let a: string, b: string, optsA: string[], optsB: string[];
        if (target.mood === "perfect") {
          const end = PERFECT_ENDINGS.find((e) => form.endsWith(e) && cs.length - Array.from(e).length >= 3) ?? "";
          if (!end) continue;
          a = form.slice(0, form.length - end.length); b = end;
          // distractors: the same verb's other real stems (ቀተለ / ቀተል / ቀትል), so the vowels matter
          const stems = [a, p!.perfect["3ms"]!, p!.perfect["2ms"]!.replace(/ከ$/u, ""), Array.from(p!.imperfect["3ms"]!).slice(1).join("")];
          optsA = shuffle(stems.filter((x, i, arr) => arr.indexOf(x) === i).slice(0, 3));
          optsB = shuffle([b, ...shuffle(PERFECT_ENDINGS.filter((e) => e !== b)).slice(0, 2)]);
        } else {
          a = cs[0]; b = cs.slice(1).join("");
          optsA = shuffle([a, ...shuffle(IMPF_PREFIXES.filter((x) => x !== a)).slice(0, 2)]);
          optsB = shuffle([b, Array.from(p!.jussive[target.person]!).slice(1).join("")].filter((x, i, arr) => arr.indexOf(x) === i));
        }
        setRound({ verb: v.headword, answer: form, parts: [optsA, optsB], target });
        setSel([null, null]);
        return;
      }
    });
  }, [db, r.done, r.step]);
  return (
    <GameShell game="build" step={r.step} total={total} mood={r.mood} combo={r.combo} say={r.say} done={r.done} score={r.score}>
      {round ? (
        <>
          <View style={{ alignItems: "center" }}><Geez text={round.verb} size="geezLarge" /></View>
          <Title style={{ textAlign: "center" }}>{t("games.buildTarget", { who: t(`person.${round.target.person}`), mood: t(`mood.${round.target.mood}`) })}</Title>
          {round.parts.map((opts, k) => (
            <Row key={k} wrap style={{ justifyContent: "center" }}>
              {opts.map((o) => <Choice key={o} text={o} disabled={r.locked} state={sel[k] === o ? "right" : undefined}
                onPress={() => setSel(k === 0 ? [o, sel[1]] : [sel[0], o])} />)}
            </Row>
          ))}
          <View style={{ alignItems: "center" }}><Geez text={`${sel[0] ?? "…"}${sel[1] ?? "…"}`} size="display" translit={false} /></View>
          <Button kid title={t("games.check")} disabled={!sel[0] || !sel[1] || r.locked}
            onPress={() => r.answer(`${sel[0]}${sel[1]}` === round.answer)} />
        </>
      ) : null}
    </GameShell>
  );
}

/* ---------- 6. ዓረፍተ ነገር ቅደም ተከተል: Sentence order (short Psalm verses) ---------- */
export function OrderGame() {
  const db = useSQLiteContext();
  const t = useT();
  const total = 5;
  const r = useRounds(total);
  // each verse is loaded with its shuffled tiles, so nothing is re-derived in an effect
  const [rounds, setRounds] = useState<{ v: Verse; tiles: { w: string; k: number }[] }[]>([]);
  const [placed, setPlaced] = useState<number[]>([]);
  useEffect(() => {
    void shortVerses(db, total).then((vs) => setRounds(vs.map((v) => ({ v, tiles: shuffle(v.words.map((w, k) => ({ w, k }))) }))));
  }, [db]);
  const v = rounds[r.step]?.v;
  const tiles = rounds[r.step]?.tiles ?? [];
  return (
    <GameShell game="order" step={r.step} total={total} mood={r.mood} combo={r.combo} say={r.say ?? t("games.tapInOrder")} done={r.done} score={r.score}>
      {v ? (
        <>
          <Body muted style={{ textAlign: "center" }}>{`${t("reader.title")} ${v.chapter}:${v.verse}`}</Body>
          {v.am ? <Body style={{ textAlign: "center" }}>{v.am}</Body> : null}
          <View style={{ minHeight: 70, flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>
            {placed.map((k) => <Geez key={k} text={v.words[k]} translit={false} />)}
          </View>
          <Row wrap style={{ justifyContent: "center" }}>
            {tiles.filter((x) => !placed.includes(x.k)).map((x) => (
              <Choice key={x.k} text={x.w} disabled={r.locked} onPress={() => {
                const next = [...placed, x.k];
                setPlaced(next);
                if (next.length === v.words.length) r.answer(next.every((k, i) => v.words[k] === v.words[i]), () => setPlaced([]));
              }} />
            ))}
          </Row>
          <Button kid kind="ghost" title="" icon={RotateCcw} accessibilityLabel={t("games.again")} onPress={() => setPlaced([])} />
        </>
      ) : null}
    </GameShell>
  );
}

/* ---------- 7. ጥቅስ ሙላ: Fill the verse ---------- */
export function FillGame() {
  const db = useSQLiteContext();
  const t = useT();
  const total = 8;
  const r = useRounds(total);
  // each verse is loaded with its blank and answer options (wrong options: words from the other verses)
  const [rounds, setRounds] = useState<{ v: Verse; gap: { k: number; options: string[] } }[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => {
    void shortVerses(db, total + 6).then((vs) => setRounds(vs.map((v) => {
      const candidates = v.words.map((w, k) => ({ w, k })).filter((x) => Array.from(x.w).length >= 3);
      const target = pick(candidates.length ? candidates : v.words.map((w, k) => ({ w, k })));
      const others = shuffle(vs.flatMap((o) => (o === v ? [] : o.words))).filter((w) => w !== target.w && Array.from(w).length >= 3);
      return { v, gap: { k: target.k, options: shuffle([target.w, ...others.slice(0, 3)]) } };
    })));
  }, [db]);
  const v = rounds[r.step]?.v;
  const gap = rounds[r.step]?.gap;
  return (
    <GameShell game="fill" step={r.step} total={total} mood={r.mood} combo={r.combo} say={r.say} done={r.done} score={r.score}>
      {v && gap ? (
        <>
          <Body muted style={{ textAlign: "center" }}>{`${t("reader.title")} ${v.chapter}:${v.verse}`}</Body>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>
            {v.words.map((w, k) => <Geez key={k} text={k === gap.k ? (picked ?? "＿＿＿") : w} translit={false} />)}
          </View>
          {v.am ? <Body style={{ textAlign: "center" }}>{v.am}</Body> : null}
          <Row wrap>
            {gap.options.map((o) => <Choice key={o} text={o} disabled={r.locked}
              state={picked === o ? (o === v.words[gap.k] ? "right" : "wrong") : undefined}
              onPress={() => { setPicked(o); r.answer(o === v.words[gap.k], () => setPicked(null)); }} />)}
          </Row>
        </>
      ) : null}
    </GameShell>
  );
}

export const GAMES = {
  fidel: FidelJourney, match: MatchGame, quiz: QuizGame, cards: CardsGame, build: BuildGame, order: OrderGame, fill: FillGame,
} as const;
export type GameId = keyof typeof GAMES;
export const GAME_LIST: GameId[] = ["fidel", "match", "quiz", "cards", "build", "order", "fill"];
