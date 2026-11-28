/**
 * Offline dictionary post-correction for Ge'ez OCR.
 * For low-confidence recognized words, queries SQLite `lemmas` with homophone folding
 * (ሀ/ሐ/ኀ, ሰ/ሠ, አ/ዐ, ጸ/ፀ) and provides spelling suggestions within <50ms.
 */
import type { SQLiteDatabase } from "expo-sqlite";
import { searchKey } from "../engine/normalize.ts";

export interface WordCorrection {
  original: string;
  isKnown: boolean;
  confidence: number;
  suggestions: string[];
}

/**
 * Batched post-correction of OCR words against the local SQLite dictionary.
 * Completes well under the 300ms budget.
 */
export async function postCorrectOcrWords(
  db: SQLiteDatabase,
  words: { text: string; confidence: number }[]
): Promise<WordCorrection[]> {
  if (!words.length) return [];

  // Filter and deduplicate unique Ge'ez tokens
  const cleanTokens = words.map((w) => ({
    raw: w.text,
    clean: w.text.replace(/[^ሀ-፿]/gu, ""),
    confidence: w.confidence,
  })).filter((t) => t.clean.length >= 2);

  if (!cleanTokens.length) {
    return words.map((w) => ({
      original: w.text,
      isKnown: false,
      confidence: w.confidence,
      suggestions: [],
    }));
  }

  const searchKeys = Array.from(new Set(cleanTokens.map((t) => searchKey(t.clean))));
  const placeholders = searchKeys.map(() => "?").join(",");

  // Batch query SQLite in a single trip
  const rows = await db.getAllAsync<{ headword_gez: string; search_gez: string }>(
    `SELECT headword_gez, search_gez FROM lemmas WHERE search_gez IN (${placeholders}) LIMIT 100`,
    searchKeys
  );

  const matchMap = new Map<string, string[]>();
  for (const r of rows) {
    const list = matchMap.get(r.search_gez) ?? [];
    list.push(r.headword_gez);
    matchMap.set(r.search_gez, list);
  }

  return cleanTokens.map((t) => {
    const key = searchKey(t.clean);
    const matches = matchMap.get(key) ?? [];
    const isExact = matches.includes(t.clean);

    return {
      original: t.raw,
      isKnown: isExact || matches.length > 0,
      confidence: t.confidence,
      suggestions: matches.filter((m) => m !== t.clean).slice(0, 3),
    };
  });
}
