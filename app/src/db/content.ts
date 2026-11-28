/**
 * Read-only queries against the bundled content DB (pipeline/schema.sql, schema_version 1).
 * Search uses FTS5 when the SQLite build has it (Android/iOS), and an equivalent LIKE search otherwise
 * (the stock web build has no FTS5).
 */
import type { SQLiteDatabase } from "expo-sqlite";
import { Lexicon, searchKey, searchKeyLatin, transliterate, type LexEntry } from "../engine";

export const SCHEMA_VERSION = 4;   // 2 the course; 3 a source per meaning field; 4 course units

export interface LemmaRow {
  id: number; headword_gez: string; translit: string | null; pos: string | null; meaning_am: string | null;
  meaning_en: string | null; kid_meaning_am: string | null; gender: string | null; verb_type: string | null;
  root_id: number | null; homograph: string | null; xref_gez: string | null; pos_detail: string | null;
  gloss_la?: string | null; frequency?: number;
  meaning_am_source?: string | null;   // whose text meaning_am is; its licence applies to that field
  kid_meaning_source?: string | null;
}
export interface SenseRow {
  id: number; order: number; definition_am: string | null; definition_en: string | null; definition_la: string | null;
  note_la: string | null; citations_json: string | null; sense_n: string | null; register: string | null; source_id: string | null;
}
export interface VerseRow {
  id: number; text_gez: string; text_am: string | null; book: string; chapter: number; verse: number; kind: string | null;
}
export interface TranslationRow { id: number; text: string; reviewed: number; confidence: number; source_id: string }
export interface SourceRow { id: string; name: string; url: string | null; license: string; attribution: string | null }

let ftsAvailable: boolean | null = null;
async function hasFts(db: SQLiteDatabase): Promise<boolean> {
  if (ftsAvailable === null) {
    try { await db.getFirstAsync("SELECT rowid FROM lemma_fts WHERE lemma_fts MATCH 'x' LIMIT 1"); ftsAvailable = true; }
    catch { ftsAvailable = false; }
  }
  return ftsAvailable;
}

const LEMMA_COLS = `l.id, l.headword_gez, l.translit, l.pos, l.meaning_am, l.meaning_en, l.kid_meaning_am, l.gender,
  l.verb_type, l.root_id, l.homograph, l.xref_gez, l.pos_detail, l.frequency, l.meaning_am_source, l.kid_meaning_source,
  (SELECT s.definition_la FROM senses s WHERE s.lemma_id = l.id AND s.definition_la IS NOT NULL ORDER BY s."order" LIMIT 1) AS gloss_la`;

function ftsQuery(key: string): string {
  return key.split(/\s+/u).filter(Boolean).map((t) => `"${t.replace(/"/g, "")}"*`).join(" ");
}
const isEthiopic = (q: string) => /[ሀ-፿]/u.test(q);

/** Ge'ez or transliteration search (direction ግዕዝ → አማርኛ). */
export async function searchLemmas(db: SQLiteDatabase, q: string, limit = 40): Promise<LemmaRow[]> {
  const query = q.trim();
  if (!query) return [];
  if (isEthiopic(query)) {
    const key = searchKey(query);
    if (await hasFts(db)) {
      return db.getAllAsync<LemmaRow>(
        `SELECT ${LEMMA_COLS} FROM lemma_fts f JOIN lemmas l ON l.id = f.rowid
         WHERE lemma_fts MATCH ? ORDER BY (l.search_gez = ?) DESC, length(l.headword_gez), l.frequency DESC LIMIT ?`,
        [`gez : (${ftsQuery(key)})`, key, limit]);
    }
    return db.getAllAsync<LemmaRow>(
      `SELECT ${LEMMA_COLS} FROM lemmas l WHERE l.search_gez LIKE ? || '%'
       ORDER BY (l.search_gez = ?) DESC, length(l.headword_gez), l.frequency DESC LIMIT ?`, [key, key, limit]);
  }
  const lat = searchKeyLatin(query);
  if (await hasFts(db)) {
    return db.getAllAsync<LemmaRow>(
      `SELECT ${LEMMA_COLS} FROM lemma_fts f JOIN lemmas l ON l.id = f.rowid
       WHERE lemma_fts MATCH ? ORDER BY length(l.headword_gez), l.frequency DESC LIMIT ?`,
      [`(lat : (${ftsQuery(lat)})) OR (en : (${ftsQuery(query.toLowerCase())}))`, limit]);
  }
  // no FTS: match the transliteration key in memory (13k short strings, fast enough)
  const lex = await getLexicon(db);
  const ids = latinIndex(lex).filter(([k]) => k.startsWith(lat)).slice(0, limit).map(([, id]) => id);
  if (!ids.length) return [];
  return db.getAllAsync<LemmaRow>(`SELECT ${LEMMA_COLS} FROM lemmas l WHERE l.id IN (${ids.map(() => "?").join(",")})`, ids);
}

/** Default list of words to show when opening the dictionary without a query. */
export async function defaultLemmas(db: SQLiteDatabase, limit = 50): Promise<LemmaRow[]> {
  return db.getAllAsync<LemmaRow>(
    `SELECT ${LEMMA_COLS} FROM lemmas l
     ORDER BY (l.kid_meaning_am IS NOT NULL) DESC, l.frequency DESC, l.id ASC LIMIT ?`,
    [limit]
  );
}

let latIdx: [string, number][] | null = null;
function latinIndex(lex: Lexicon): [string, number][] {
  if (!latIdx) latIdx = lex.entries.map((e) => [searchKeyLatin(transliterate(e.headword)), e.id] as [string, number])
    .sort((a, b) => a[0].length - b[0].length);
  return latIdx;
}

/** Amharic → Ge'ez: Amharic meanings, plus Amharic Psalm translations containing the word. */
export async function searchAmharic(db: SQLiteDatabase, q: string, limit = 30) {
  const key = searchKey(q);
  if (!key) return { lemmas: [] as LemmaRow[], verses: [] as (VerseRow & { am: string; reviewed: number })[] };
  const lemmas = await db.getAllAsync<LemmaRow>(
    `SELECT ${LEMMA_COLS} FROM lemmas l WHERE l.meaning_am LIKE '%' || ? || '%' OR l.kid_meaning_am LIKE '%' || ? || '%' LIMIT ?`,
    [q.trim(), q.trim(), limit]);
  const verses = await db.getAllAsync<VerseRow & { am: string; reviewed: number }>(
    `SELECT s.id, s.text_gez, s.book, s.chapter, s.verse, s.kind, t.text AS am, t.reviewed
     FROM translations t JOIN translation_targets tt ON tt.translation_id = t.id JOIN sentences s ON s.id = tt.sentence_id
     WHERE t.lang = 'am' AND t.search_key LIKE '%' || ? || '%' ORDER BY s.chapter, s.verse LIMIT ?`, [key, limit]);
  return { lemmas, verses };
}

export function getLemma(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<LemmaRow>(`SELECT ${LEMMA_COLS} FROM lemmas l WHERE l.id = ?`, [id]);
}
export function getSenses(db: SQLiteDatabase, id: number) {
  return db.getAllAsync<SenseRow>(`SELECT * FROM senses WHERE lemma_id = ? ORDER BY "order"`, [id]);
}
export function getForms(db: SQLiteDatabase, id: number) {
  return db.getAllAsync<{ form_gez: string; number: string | null }>(`SELECT form_gez, number FROM forms WHERE lemma_id = ?`, [id]);
}
export async function getRootFamily(db: SQLiteDatabase, lemma: LemmaRow) {
  if (!lemma.root_id) return { root: null, members: [] as LemmaRow[] };
  const root = await db.getFirstAsync<{ id: number; headword_gez: string | null; lemma_id: number | null }>(
    "SELECT id, headword_gez, lemma_id FROM roots WHERE id = ?", [lemma.root_id]);
  const members = await db.getAllAsync<LemmaRow>(
    `SELECT ${LEMMA_COLS} FROM lemmas l WHERE l.root_id = ? ORDER BY l.id LIMIT 60`, [lemma.root_id]);
  return { root, members };
}
export function getExamples(db: SQLiteDatabase, id: number, limit = 8) {
  // Amharic: a paired translation (Psalter: Flad's OCR, with its review flag) or the sentence's own (AGE dataset)
  return db.getAllAsync<VerseRow & { verified: number; basis: string; am: string | null; en: string | null; reviewed: number | null; source_id: string }>(
    `SELECT * FROM (
       SELECT s.id, s.text_gez, s.book, s.chapter, s.verse, s.kind, e.verified, e.basis, s.text_en AS en, s.source_id,
              COALESCE((SELECT t.text FROM translation_targets tt JOIN translations t ON t.id = tt.translation_id
                        WHERE tt.sentence_id = s.id AND t.lang = 'am' LIMIT 1), s.text_am) AS am,
              COALESCE((SELECT t.reviewed FROM translation_targets tt JOIN translations t ON t.id = tt.translation_id
                        WHERE tt.sentence_id = s.id AND t.lang = 'am' LIMIT 1), 1) AS reviewed
       FROM examples e JOIN sentences s ON s.id = e.sentence_id WHERE e.lemma_id = ?)
     ORDER BY verified DESC, (basis = 'citation') DESC, (am IS NULL), length(text_gez) LIMIT ?`, [id, limit]);
}
export function getLemmaSources(db: SQLiteDatabase, id: number) {
  return db.getAllAsync<SourceRow & { ref: string | null }>(
    `SELECT s.*, ls.ref FROM lemma_sources ls JOIN sources s ON s.id = ls.source_id WHERE ls.lemma_id = ?`, [id]);
}
export function getSources(db: SQLiteDatabase) {
  return db.getAllAsync<SourceRow>("SELECT id, name, url, license, attribution FROM sources ORDER BY id");
}
export function getMeta(db: SQLiteDatabase) {
  return db.getAllAsync<{ key: string; value: string }>("SELECT key, value FROM db_meta");
}

/** All verses of one psalm (Ethiopic / LXX numbering), each with its Amharic translation if any. */
export function getPsalm(db: SQLiteDatabase, chapter: number) {
  return db.getAllAsync<VerseRow & { am: string | null; reviewed: number | null }>(
    `SELECT s.id, s.text_gez, s.book, s.chapter, s.verse, s.kind,
            (SELECT t.text FROM translation_targets tt JOIN translations t ON t.id = tt.translation_id
             WHERE tt.sentence_id = s.id AND t.lang = 'am' ORDER BY t.reviewed DESC, t.confidence DESC LIMIT 1) AS am,
            (SELECT t.reviewed FROM translation_targets tt JOIN translations t ON t.id = tt.translation_id
             WHERE tt.sentence_id = s.id AND t.lang = 'am' ORDER BY t.reviewed DESC, t.confidence DESC LIMIT 1) AS reviewed
     FROM sentences s WHERE s.book = 'PSA' AND s.chapter = ? ORDER BY s.verse`, [chapter]);
}

/** Exact or near match of a Ge'ez sentence against the verse corpus (translator step 1). */
export async function matchVerse(db: SQLiteDatabase, text: string) {
  const key = searchKey(text);
  if (key.split(" ").length < 2) return null;
  return db.getFirstAsync<VerseRow & { am: string | null; reviewed: number | null }>(
    `SELECT s.id, s.text_gez, s.book, s.chapter, s.verse, s.kind,
            (SELECT t.text FROM translation_targets tt JOIN translations t ON t.id = tt.translation_id
             WHERE tt.sentence_id = s.id AND t.lang = 'am' LIMIT 1) AS am,
            (SELECT t.reviewed FROM translation_targets tt JOIN translations t ON t.id = tt.translation_id
             WHERE tt.sentence_id = s.id AND t.lang = 'am' LIMIT 1) AS reviewed
     FROM sentences s WHERE s.search_gez LIKE '%' || ? || '%' ORDER BY length(s.search_gez) LIMIT 1`, [key]);
}

/** Deterministic "word of the day": a word with a root family and an example, picked by date. */
export async function wordOfDay(db: SQLiteDatabase, date = new Date()) {
  const n = Number(`${date.getFullYear()}${date.getMonth()}${date.getDate()}`);
  const pool = await db.getFirstAsync<{ c: number }>(
    "SELECT COUNT(*) AS c FROM lemmas WHERE frequency > 2 AND pos IN ('noun','verb','adj')");
  if (!pool?.c) return null;
  return db.getFirstAsync<LemmaRow>(
    `SELECT ${LEMMA_COLS} FROM lemmas l WHERE l.frequency > 2 AND l.pos IN ('noun','verb','adj')
     ORDER BY l.id LIMIT 1 OFFSET ?`, [n % pool.c]);
}

let lexiconPromise: Promise<Lexicon> | null = null;
/** The grammar engine's lexicon, loaded once from the DB. */
export function getLexicon(db: SQLiteDatabase): Promise<Lexicon> {
  if (!lexiconPromise) {
    lexiconPromise = db.getAllAsync<LexEntry & { gl: string | null }>(
      `SELECT l.id, l.headword_gez AS headword, l.pos, l.verb_type AS verbType, r.headword_gez AS rootHeadword,
              COALESCE(l.kid_meaning_am, l.meaning_am, l.meaning_en,
                (SELECT s.definition_la FROM senses s WHERE s.lemma_id = l.id AND s.definition_la IS NOT NULL ORDER BY s."order" LIMIT 1)) AS gl,
              CASE WHEN COALESCE(l.kid_meaning_am, l.meaning_am) IS NOT NULL THEN 'am'
                   WHEN l.meaning_en IS NOT NULL THEN 'en' ELSE 'la' END AS glossLang
       FROM lemmas l LEFT JOIN roots r ON r.id = l.root_id`)
      .then((rows) => new Lexicon(rows.map((r) => ({ ...r, gloss: r.gl }))));
  }
  return lexiconPromise;
}

/* ---------- the course ---------- */
export interface LessonRow {
  slug: string; unit: number; order: number; title_am: string; title_en: string; status: string;
  body_md_am: string; body_md_en: string | null; level: string; exercises_json: string | null;
}
export function getCourse(db: SQLiteDatabase) {
  return db.getAllAsync<Pick<LessonRow, "slug" | "unit" | "order" | "title_am" | "title_en" | "status">>(
    `SELECT slug, unit, "order", title_am, title_en, status FROM grammar_lessons WHERE level = 'simple' ORDER BY unit, "order"`);
}
export function getLesson(db: SQLiteDatabase, slug: string, level: "simple" | "detailed") {
  return db.getFirstAsync<LessonRow>(
    `SELECT slug, unit, "order", title_am, title_en, status, body_md_am, body_md_en, level, exercises_json
     FROM grammar_lessons WHERE slug = ? AND level = ?`, [slug, level]);
}

/** A word by spelling: the exact spelling first (አንበሳ, not ዐንበሳ), then homophones; entries with an Amharic meaning first. */
export function getWordByText(db: SQLiteDatabase, text: string) {
  return db.getFirstAsync<{ id: number; headword_gez: string; meaning_am: string | null; pos: string | null }>(
    `SELECT id, headword_gez, COALESCE(kid_meaning_am, meaning_am) AS meaning_am, pos FROM lemmas
     WHERE search_gez = ? ORDER BY (headword_gez != ?), (COALESCE(kid_meaning_am, meaning_am) IS NULL), frequency DESC LIMIT 1`, [searchKey(text), text]);
}

/** Nouns that have a plural recorded by Dillmann (for the plural exercise). */
export function nounsWithPlural(db: SQLiteDatabase, limit = 40) {
  return db.getAllAsync<{ headword_gez: string; plural: string }>(
    `SELECT l.headword_gez, MIN(f.form_gez) AS plural FROM forms f JOIN lemmas l ON l.id = f.lemma_id
     WHERE f.number = 'plural' AND l.frequency >= 1 AND length(l.headword_gez) <= 5 AND l.meaning_am IS NOT NULL
     GROUP BY l.id ORDER BY l.frequency DESC LIMIT ?`, [limit]);
}

export function getVerse(db: SQLiteDatabase, book: string, chapter: number, verse: number) {
  return db.getFirstAsync<VerseRow & { am: string | null; reviewed: number | null }>(
    `SELECT s.id, s.text_gez, s.book, s.chapter, s.verse, s.kind,
            COALESCE((SELECT t.text FROM translation_targets tt JOIN translations t ON t.id = tt.translation_id
                      WHERE tt.sentence_id = s.id AND t.lang = 'am' LIMIT 1), s.text_am) AS am,
            COALESCE((SELECT t.reviewed FROM translation_targets tt JOIN translations t ON t.id = tt.translation_id
                      WHERE tt.sentence_id = s.id AND t.lang = 'am' LIMIT 1), 1) AS reviewed
     FROM sentences s WHERE s.book = ? AND s.chapter = ? AND s.verse = ?`, [book, chapter, verse]);
}

/** Kidane Wold Kifle's definitions are full paragraphs; a learner needs the first few words. */
export function shortMeaning(m: string | null | undefined, words = 4): string {
  if (!m) return "";
  const parts = m.replace(/[።፤፣]/gu, " ").split(/\s+/u).filter(Boolean);
  return parts.slice(0, words).join(" ") + (parts.length > words ? " …" : "");
}

/** Kidane Wold Kifle's attested 3ms imperfect (ካልዓይ) and jussive (ሣልሳይ) of a verb, by its perfect (ቀዳማይ). */
export async function attestedForms(db: SQLiteDatabase, perfect: string) {
  return db.getFirstAsync<{ id: number; headword_gez: string; imperfect: string | null; jussive: string | null }>(
    `SELECT l.id, l.headword_gez,
            (SELECT f.form_gez FROM forms f WHERE f.lemma_id = l.id AND f.source_id = 'kidane_wold' AND f.tense = 'imperfect' LIMIT 1) AS imperfect,
            (SELECT f.form_gez FROM forms f WHERE f.lemma_id = l.id AND f.source_id = 'kidane_wold' AND f.tense = 'jussive' LIMIT 1) AS jussive
     FROM lemmas l WHERE l.search_gez = ?
     ORDER BY (SELECT COUNT(*) FROM forms f WHERE f.lemma_id = l.id AND f.source_id = 'kidane_wold') DESC, l.frequency DESC LIMIT 1`,
    [searchKey(perfect)]);
}

/** Every verse of one psalm (Ge'ez), for reading practice. */
export function psalmVerses(db: SQLiteDatabase, chapter: number) {
  return db.getAllAsync<{ id: number; verse: number; text_gez: string }>(
    `SELECT id, verse, text_gez FROM sentences WHERE book = 'PSA' AND chapter = ? AND kind = 'verse' ORDER BY verse`, [chapter]);
}

/** Other dictionary words from the same root (Dillmann's root families). */
export function rootSiblings(db: SQLiteDatabase, lemmaId: number, n = 6) {
  return db.getAllAsync<{ id: number; headword_gez: string }>(
    `SELECT id, headword_gez FROM lemmas WHERE root_id = (SELECT root_id FROM lemmas WHERE id = ?) AND id != ?
       AND length(headword_gez) <= 7 ORDER BY frequency DESC LIMIT ?`, [lemmaId, lemmaId, n]);
}

/** The course outline: parts and units (pipeline/lessons/units.json). */
export function getUnits(db: SQLiteDatabase) {
  return db.getAllAsync<{ unit: number; part: number; title_am: string; title_en: string; part_am: string; part_en: string }>(
    `SELECT u.unit, u.part, u.title_am, u.title_en, p.title_am AS part_am, p.title_en AS part_en
     FROM course_units u JOIN course_parts p ON p.part = u.part ORDER BY u.unit`);
}

/** "መዝሙረ ዳዊት 22:1", "1 Kings 3:4": a verse label in the UI language (book names are UI strings: i18n book.*). */
export function verseLabel(t: (k: string, p?: Record<string, string | number>) => string,
  v: { book?: string | null; chapter: number; verse: number; kind?: string | null }) {
  // dataset sentences (AGE, Jubilees from AGE, GeezSwitch) have no real chapter:verse, only a row number
  if (v.book && DATASET_BOOKS.has(v.book)) return t(`book.${v.book}`);
  // OCR'd books are referenced by page (chapter = page number), since OCR'd verse numbers are unreliable
  if (v.kind === "ocr") return `${t(`book.${v.book}`)} · ${t("common.page", { n: v.chapter })}`;
  return `${t(`book.${v.book ?? "PSA"}`)} ${v.chapter}:${v.verse}`;
}
const DATASET_BOOKS = new Set(["AGE", "JUB", "GSW"]);
