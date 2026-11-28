/**
 * Runs every content query the screens and games use against the real DB (Node's SQLite, through a tiny adapter
 * with the same async API as expo-sqlite). Catches SQL mistakes in screens that are hard to click through.
 *   npx tsx scripts/smoke-queries.mts
 */
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as C from "../src/db/content";
import * as G from "../src/games/data";
import { buildLessonQuestions } from "../src/learn/exercises";

const file = join(dirname(fileURLToPath(import.meta.url)), "../assets/db/mezgebe.db");
const raw = new DatabaseSync(file, { readOnly: true });
const args = (p: unknown) => (p === undefined ? [] : Array.isArray(p) ? p : [p]);
const db = {
  getAllAsync: async (sql: string, p?: unknown) => raw.prepare(sql).all(...(args(p) as never[])),
  getFirstAsync: async (sql: string, p?: unknown) => raw.prepare(sql).get(...(args(p) as never[])) ?? null,
} as never;

const checks: Array<[string, () => Promise<unknown>]> = [
  ["searchLemmas ቀደሰ", () => C.searchLemmas(db, "ቀደሰ")],
  ["searchLemmas ብርሀን (homophone)", () => C.searchLemmas(db, "ብርሀን")],
  ["searchLemmas qadasa", () => C.searchLemmas(db, "qadasa")],
  ["searchAmharic እግዚአብሔር", () => C.searchAmharic(db, "እግዚአብሔር").then((r) => [...r.lemmas, ...r.verses])],
  ["getLemma/getSenses/getForms/getExamples/getLemmaSources ቀደሰ", async () => {
    const id = (await C.searchLemmas(db, "ቀደሰ"))[0].id;
    const l = (await C.getLemma(db, id))!;
    return [l, ...(await C.getSenses(db, id)), ...(await C.getExamples(db, id)), ...(await C.getLemmaSources(db, id)),
      ...(await C.getRootFamily(db, l)).members, ...(await C.getForms(db, id))];
  }],
  ["getPsalm 22", () => C.getPsalm(db, 22)],
  ["matchVerse Ps 1:1 fragment", async () => [await C.matchVerse(db, "ብፁዕ ፡ ብእሲ ፡ ዘኢሖረ ፡ በምክረ ፡ ረሲዓን")].filter(Boolean)],
  ["wordOfDay", async () => [await C.wordOfDay(db)].filter(Boolean)],
  ["getSources / getMeta", async () => [...(await C.getSources(db)), ...(await C.getMeta(db))]],
  ["getLexicon", async () => (await C.getLexicon(db)).entries],
  ["games: easyWords", () => G.easyWords(db, 8)],
  ["games: rootQuestion", async () => { const q = await G.rootQuestion(db); return q ? q.options : []; }],
  ["games: shortVerses", () => G.shortVerses(db, 5)],
  ["games: frequentVerbs", () => G.frequentVerbs(db)],
  ["course: getCourse", () => C.getCourse(db)],
  ["course: getUnits", () => C.getUnits(db)],
  ["course: getLesson u067 detailed", async () => [await C.getLesson(db, "u067-l1-hollow-w", "detailed")].filter(Boolean)],
  ["course: attestedForms ቆመ", async () => [await C.attestedForms(db, "ቆመ")].filter((r) => r?.imperfect)],
  ["course: psalmVerses 1", () => C.psalmVerses(db, 1)],
  ["course: rootSiblings ቀደሰ", async () => C.rootSiblings(db, (await C.searchLemmas(db, "ቀደሰ"))[0].id)],
  ["course: getWordByText አንበሳ (exact spelling, gloss)", async () =>
    [await C.getWordByText(db, "አንበሳ")].filter((r) => r?.headword_gez === "አንበሳ" && r.meaning_am === "አንበሳ")],
  ["course: practice questions for every lesson", async () => {
    const lex = await C.getLexicon(db);
    const t = (k: string) => k;
    const course = await C.getCourse(db);
    const empty: string[] = [], bad: string[] = [];
    let total = 0;
    for (const l of course) {
      const row = (await C.getLesson(db, l.slug, "simple"))!;
      const qs = await buildLessonQuestions(db, lex, JSON.parse(row.exercises_json ?? "[]"), t);
      total += qs.length;
      if (!qs.length) empty.push(l.slug);
      for (const q of qs) if (!q.options.includes(q.answer) || new Set(q.options).size !== q.options.length) bad.push(`${l.slug}: ${q.prompt}`);
    }
    if (empty.length) console.log("   lessons without questions:", empty.join(" "));
    if (bad.length) console.log("   bad questions:", bad.slice(0, 10).join(" | "));
    console.log(`   ${total} questions from ${course.length} lessons`);
    return empty.length || bad.length ? [] : course;
  }],
];

let failed = 0;
for (const [name, fn] of checks) {
  try {
    const r = (await fn()) as unknown[];
    const n = Array.isArray(r) ? r.length : 1;
    console.log(`${n > 0 ? "ok  " : "EMPTY"} ${name}: ${n}`);
    if (!n) failed++;
  } catch (e) {
    failed++;
    console.log(`FAIL ${name}: ${(e as Error).message}`);
  }
}
const m = await C.matchVerse(db, "ብፁዕ ፡ ብእሲ ፡ ዘኢሖረ ፡ በምክረ ፡ ረሲዓን");
console.log("matchVerse →", m ? `PSA ${m.chapter}:${m.verse}` : "none");
process.exit(failed ? 1 : 0);
