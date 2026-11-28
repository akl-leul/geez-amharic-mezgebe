/**
 * Game content, all drawn from real data: dictionary words, Dillmann's root families, Psalm verses, and the
 * grammar engine. Nothing is made up for the games.
 */
import type { SQLiteDatabase } from "expo-sqlite";
import { shortMeaning } from "../db/content";
import { tokenize, transliterate } from "../engine";

export function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
export const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

export interface Word { id: number; headword: string; meaning: string | null; rootId: number | null }

/** Common, short words (good for children): frequent in the Psalms, 2–4 letters. */
export async function easyWords(db: SQLiteDatabase, n = 40): Promise<Word[]> {
  const rows = await db.getAllAsync<{ id: number; headword_gez: string; meaning: string | null; root_id: number | null }>(
    `SELECT id, headword_gez, COALESCE(kid_meaning_am, meaning_am) AS meaning, root_id FROM lemmas
     WHERE frequency >= 2 AND length(headword_gez) BETWEEN 2 AND 4 AND headword_gez NOT LIKE '% %'
     ORDER BY frequency DESC LIMIT 400`);
  return shuffle(rows).slice(0, n).map((r) => ({ id: r.id, headword: r.headword_gez, meaning: r.meaning ? shortMeaning(r.meaning, 3) : null, rootId: r.root_id }));
}

/** A word whose root family has at least 3 members, one sibling, and words from other families. */
export async function rootQuestion(db: SQLiteDatabase) {
  const fam = await db.getFirstAsync<{ root_id: number }>(
    `SELECT root_id FROM lemmas WHERE root_id IS NOT NULL AND frequency >= 1 GROUP BY root_id HAVING COUNT(*) >= 3 ORDER BY RANDOM() LIMIT 1`);
  if (!fam) return null;
  const members = shuffle(await db.getAllAsync<{ id: number; headword_gez: string }>(
    "SELECT id, headword_gez FROM lemmas WHERE root_id = ? AND length(headword_gez) <= 6", [fam.root_id]));
  if (members.length < 2) return null;
  const others = await db.getAllAsync<{ headword_gez: string }>(
    `SELECT headword_gez FROM lemmas WHERE root_id IS NOT NULL AND root_id != ? AND frequency >= 1 AND length(headword_gez) <= 6
     ORDER BY RANDOM() LIMIT 3`, [fam.root_id]);
  return { prompt: members[0].headword_gez, answer: members[1].headword_gez, options: shuffle([members[1].headword_gez, ...others.map((o) => o.headword_gez)]) };
}

export interface Verse { chapter: number; verse: number; text: string; words: string[]; am: string | null }

/** Short Psalm verses (4–7 words), with the Amharic only when it passed review/confidence gates. */
export async function shortVerses(db: SQLiteDatabase, n = 10): Promise<Verse[]> {
  const rows = await db.getAllAsync<{ chapter: number; verse: number; text_gez: string; am: string | null }>(
    `SELECT s.chapter, s.verse, s.text_gez,
            (SELECT t.text FROM translation_targets tt JOIN translations t ON t.id = tt.translation_id
             WHERE tt.sentence_id = s.id AND t.lang = 'am' LIMIT 1) AS am
     FROM sentences s WHERE s.book = 'PSA' AND s.kind = 'verse' AND length(s.text_gez) BETWEEN 18 AND 60
     ORDER BY RANDOM() LIMIT 80`);
  return rows.map((r) => ({ chapter: r.chapter, verse: r.verse, text: r.text_gez, words: tokenize(r.text_gez), am: r.am }))
    .filter((v) => v.words.length >= 4 && v.words.length <= 7).slice(0, n);
}

/** Wrong-but-plausible transliterations: other words' readings of similar length. */
export function translitOptions(word: string, pool: Word[]): string[] {
  const right = transliterate(word);
  const wrong = shuffle(pool.filter((p) => p.headword !== word)).map((p) => transliterate(p.headword))
    .filter((x) => x !== right).slice(0, 3);
  return shuffle([right, ...wrong]);
}

export async function frequentVerbs(db: SQLiteDatabase) {
  return db.getAllAsync<{ id: number; headword: string; verbType: string; rootHeadword: string | null }>(
    `SELECT l.id, l.headword_gez AS headword, l.verb_type AS verbType, r.headword_gez AS rootHeadword
     FROM lemmas l LEFT JOIN roots r ON r.id = l.root_id
     WHERE l.verb_type LIKE 'I,%' AND length(l.headword_gez) = 3 ORDER BY l.frequency DESC LIMIT 300`);
}
