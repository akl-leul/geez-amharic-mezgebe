/**
 * Turns a lesson's practice spec (pipeline/lessons, ::: exercises) into questions. Answers always come from
 * data: the Unicode layout (letters), the dictionary (meanings, plurals), the grammar engine (verb and noun
 * forms) or the lesson's own grammar table (match_pairs). Wrong options are other real items of the same kind.
 */
import type { SQLiteDatabase } from "expo-sqlite";
import { attestedForms, getWordByText, nounsWithPlural, psalmVerses, rootSiblings, shortMeaning } from "../db/content";
import {
  compose, conjugate, inflectNoun, parse, parseStemLabels, PERSONS, IMPERATIVE_PERSONS, radicalsForEntry,
  toEthiopic, transliterate, type Lexicon, type Mood, type NounForm, type Person,
} from "../engine";
import { pick, shuffle } from "../games/data";

export interface Question {
  ask: string;                 // i18n key, filled with askParams
  askParams?: Record<string, string | number>;
  prompt: string;              // the big text shown
  promptGeez: boolean;
  options: string[];
  answer: string;
  optionsGeez: boolean;
}
export interface ExerciseSpec {
  type: string; count?: number; words?: string[]; rows?: string[]; pairs?: [string, string][];
  verb?: string; mood?: Mood; nouns?: string[]; forms?: NounForm[]; max?: number;
  tense?: "imperfect" | "jussive"; psalms?: number[];
}
type T = (k: string, p?: Record<string, string | number>) => string;

const uniq = (a: string[]) => a.filter((x, i) => x && a.indexOf(x) === i);
function withDistractors(answer: string, pool: string[], n = 3): string[] {
  return shuffle(uniq([answer, ...shuffle(pool.filter((p) => p !== answer)).slice(0, n)]));
}

async function build(db: SQLiteDatabase, lex: Lexicon, ex: ExerciseSpec, t: T): Promise<Question[]> {
  const count = ex.count ?? 5;
  const out: Question[] = [];
  switch (ex.type) {
    case "fidel_order": {
      const rows = (ex.rows ?? ["ሀ"]).map((ch) => parse(ch)?.row).filter((r): r is number => r !== undefined);
      for (let i = 0; i < count; i++) {
        // labiovelar rows (ቈ ኰ ጐ ኈ) have only five orders: ask only for orders that exist
        const row = pick(rows);
        const all = Array.from({ length: 7 }, (_, k) => compose(row, k)).filter((x): x is string => !!x);
        const orders = Array.from({ length: 7 }, (_, k) => k).filter((k) => compose(row, k));
        const o = pick(orders);
        const answer = compose(row, o)!;
        out.push({ ask: "learn.q.order", askParams: { n: o + 1, name: t(`learn.order.${o}`) }, prompt: compose(row, 0)!,
          promptGeez: true, options: withDistractors(answer, all), answer, optionsGeez: true });
      }
      break;
    }
    case "read_word": {
      const words = ex.words ?? [];
      for (const w of shuffle(words).slice(0, count)) {
        out.push({ ask: "learn.q.read", prompt: w, promptGeez: true, answer: transliterate(w),
          options: withDistractors(transliterate(w), words.map(transliterate)), optionsGeez: false });
      }
      break;
    }
    case "meaning": {
      const found = (await Promise.all((ex.words ?? []).map((w) => getWordByText(db, w))))
        .filter((r): r is NonNullable<typeof r> => !!r && !!r.meaning_am);
      const meanings = found.map((r) => shortMeaning(r.meaning_am, 3));
      for (const r of shuffle(found).slice(0, count)) {
        const answer = shortMeaning(r.meaning_am, 3);
        out.push({ ask: "learn.q.meaning", prompt: r.headword_gez, promptGeez: true, answer,
          options: withDistractors(answer, meanings), optionsGeez: false });
      }
      break;
    }
    case "match_pairs": {
      const pairs = ex.pairs ?? [];
      for (const [gez, am] of shuffle(pairs).slice(0, count)) {
        out.push({ ask: "learn.q.meaning", prompt: gez, promptGeez: true, answer: am,
          options: withDistractors(am, pairs.map((p) => p[1])), optionsGeez: false });
      }
      break;
    }
    case "conjugate": {
      const entry = lex.lookup(ex.verb ?? "").find((e) => e.verbType) ?? null;
      const lab = entry ? parseStemLabels(entry.verbType)[0] : null;
      const rad = entry && lab ? radicalsForEntry(entry, lab.stem) : null;
      const own = entry && lab ? radicalsForEntry({ ...entry, rootHeadword: null }, lab.stem) !== null : false;
      const p = entry && lab && rad ? conjugate({ headword: own ? entry.headword : undefined, radicals: rad, stem: lab.stem, type: lab.type }) : null;
      const mood = ex.mood ?? "perfect";
      const table = p ? (mood === "gerund" ? p.gerund : mood === "infinitive" ? undefined : p[mood as "perfect" | "imperfect" | "jussive" | "imperative"]) : undefined;
      if (!table) break;
      const persons = (mood === "imperative" ? IMPERATIVE_PERSONS : PERSONS).filter((x) => (table as Record<string, string | null>)[x]);
      const forms = persons.map((x) => (table as Record<string, string>)[x]);
      for (const person of shuffle([...persons]).slice(0, count)) {
        const answer = (table as Record<Person, string>)[person];
        out.push({ ask: "learn.q.conjugate", askParams: { who: t(`person.${person}`), mood: t(`mood.${mood}`) },
          prompt: entry!.headword, promptGeez: true, answer, options: withDistractors(answer, forms), optionsGeez: true });
      }
      break;
    }
    case "noun_suffix": {
      const forms: NounForm[] = ex.forms ?? ["my", "your_m", "his", "her", "our", "their_m", "acc"];
      for (let i = 0; i < count; i++) {
        const noun = pick(ex.nouns ?? ["ንጉሥ"]);
        const f = pick(forms);
        const answer = inflectNoun(noun, f);
        if (!answer) continue;
        const pool = (["my", "your_m", "your_f", "his", "her", "our", "their_m", "acc"] as NounForm[]).map((x) => inflectNoun(noun, x) ?? "");
        out.push({ ask: "learn.q.noun", askParams: { form: t(`nounForm.${f}`) }, prompt: noun, promptGeez: true,
          answer, options: withDistractors(answer, pool), optionsGeez: true });
      }
      break;
    }
    case "number": {
      const max = ex.max ?? 100;
      for (let i = 0; i < count; i++) {
        const n = 1 + Math.floor(Math.random() * max);
        const answer = toEthiopic(n);
        const pool = Array.from({ length: 12 }, () => toEthiopic(1 + Math.floor(Math.random() * max)));
        out.push({ ask: "learn.q.number", prompt: String(n), promptGeez: false, answer, options: withDistractors(answer, pool), optionsGeez: true });
      }
      break;
    }
    case "plural": {
      const nouns = await nounsWithPlural(db, 40);
      for (const r of shuffle(nouns).slice(0, count)) {
        out.push({ ask: "learn.q.plural", prompt: r.headword_gez, promptGeez: true, answer: r.plural,
          options: withDistractors(r.plural, nouns.map((x) => x.plural)), optionsGeez: true });
      }
      break;
    }
    case "attested": {
      // Kidane Wold Kifle's attested ካልዓይ/ሣልሳይ: the other tense of the same verb is the hardest distractor
      const tense = ex.tense ?? "imperfect";
      const rows = (await Promise.all((ex.words ?? []).map((w) => attestedForms(db, w))))
        .filter((r): r is NonNullable<typeof r> => !!r && !!r.imperfect && !!r.jussive);
      const pool = rows.map((r) => r[tense]!);
      for (const r of shuffle(rows).slice(0, count)) {
        const answer = r[tense]!;
        const other = r[tense === "imperfect" ? "jussive" : "imperfect"]!;
        const options = shuffle(uniq([answer, other, ...shuffle(pool.filter((x) => x !== answer && x !== other)).slice(0, 2)]));
        out.push({ ask: "learn.q.attested", askParams: { mood: t(`mood.${tense}`) }, prompt: r.headword_gez, promptGeez: true,
          answer, options, optionsGeez: true });
      }
      break;
    }
    case "verse_cloze": {
      // a real verse with one word hidden; the options are other words of the same psalm
      const verses = (await Promise.all((ex.psalms ?? [1]).map((n) => psalmVerses(db, n)))).flat();
      const allWords = uniq(verses.flatMap((v) => v.text_gez.split(/[\s፡።፣፤፥፦]+/u)).filter((w) => w.length >= 2));
      for (const v of shuffle(verses).slice(0, count)) {
        const words = v.text_gez.split(/[\s፡።፣፤፥፦]+/u).filter(Boolean);
        const candidates = words.map((w, i) => [w, i] as const).filter(([w]) => w.length >= 3);
        if (!candidates.length || words.length < 3) continue;
        const [answer, at] = pick(candidates);
        const shown = words.map((w, i) => (i === at ? "＿＿" : w)).join(" ");
        out.push({ ask: "learn.q.cloze", prompt: shown,
          promptGeez: true, answer, options: withDistractors(answer, allWords.filter((w) => !words.includes(w))), optionsGeez: true });
      }
      break;
    }
    case "root_family": {
      const found = (await Promise.all((ex.words ?? []).map((w) => getWordByText(db, w)))).filter((r): r is NonNullable<typeof r> => !!r);
      const fams = await Promise.all(found.map(async (r) => ({ r, sib: await rootSiblings(db, r.id) })));
      const usable = fams.filter((f) => f.sib.length);
      for (const f of shuffle(usable).slice(0, count)) {
        const answer = pick(f.sib).headword_gez;
        const others = usable.filter((g) => g !== f).flatMap((g) => [g.r.headword_gez, ...g.sib.map((s) => s.headword_gez)]);
        out.push({ ask: "learn.q.family", prompt: f.r.headword_gez, promptGeez: true, answer,
          options: withDistractors(answer, others.filter((o) => !f.sib.some((s) => s.headword_gez === o))), optionsGeez: true });
      }
      break;
    }
  }
  return out.filter((q) => q.options.length >= 2);
}

export async function buildLessonQuestions(db: SQLiteDatabase, lex: Lexicon, specs: ExerciseSpec[], t: T): Promise<Question[]> {
  const all: Question[] = [];
  for (const s of specs) all.push(...(await build(db, lex, s, t)));
  return all;
}
