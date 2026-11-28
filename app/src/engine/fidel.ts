/**
 * Ethiopic Unicode structure (U+1200–U+137F): rows of 8, one per consonant, columns = vowel orders.
 * Port of pipeline/mezgebe/fidel.py: everything comes from the Unicode layout, no lexical data.
 */

export const ORDER_NAMES: readonly (readonly [string, string])[] = [
  ["ግዕዝ", "1st"], ["ካዕብ", "2nd"], ["ሣልስ", "3rd"], ["ራብዕ", "4th"],
  ["ኃምስ", "5th"], ["ሳድስ", "6th"], ["ሳብዕ", "7th"], ["ዲቃላ", "8th"],
];

/** Latin consonant per row index ((codepoint - 0x1200) >> 3). */
export const ROW_CONSONANT: readonly string[] = [
  "h", "l", "ḥ", "m", "ś", "r", "s", "š",
  "q", "qʷ", "q̱", "q̱ʷ", "b", "v", "t", "č",
  "ḫ", "ḫʷ", "n", "ñ", "ʾ", "k", "kʷ", "x",
  "xʷ", "w", "ʿ", "z", "ž", "y", "d", "ḏ",
  "ǧ", "g", "gʷ", "ŋ", "ṭ", "č̣", "p̣", "ṣ",
  "ṣ́", "f", "p",
];

export const LABIO_ROWS: ReadonlySet<number> = new Set([9, 11, 17, 22, 24, 34]);
/** Laryngeals ሀ ሐ ኀ አ ዐ and the semivowels ወ የ: radicals that make a verb "weak". */
export const LARYNGEAL_ROWS: ReadonlySet<number> = new Set([0, 2, 16, 20, 26]);
export const SEMIVOWEL_ROWS: ReadonlySet<number> = new Set([25, 29]);

export const VOWELS = ["ä", "u", "i", "a", "e", "ǝ", "o"] as const;
export const LABIO_VOWELS: Readonly<Record<number, string>> = { 0: "ä", 2: "i", 3: "a", 4: "e", 5: "ǝ" };

const BLOCK = 0x1200;
const SYLLABLE_END = 0x1357;

/** Unassigned code points inside the syllable range (labiovelar rows have holes). */
const UNASSIGNED = new Set<number>([
  0x1249, 0x124e, 0x124f, 0x1257, 0x1259, 0x125e, 0x125f, 0x1289, 0x128e, 0x128f,
  0x12b1, 0x12b6, 0x12b7, 0x12bf, 0x12c1, 0x12c6, 0x12c7, 0x12d7, 0x1311, 0x1316, 0x1317,
]);

export interface Syllable { char: string; row: number; order: number; consonant: string; labio: boolean }

export function isEthiopic(ch: string): boolean {
  const cp = ch.codePointAt(0) ?? 0;
  return (cp >= 0x1200 && cp <= 0x137f) || (cp >= 0x1380 && cp <= 0x139f) ||
    (cp >= 0x2d80 && cp <= 0x2ddf) || (cp >= 0xab00 && cp <= 0xab2f);
}

export function isSyllable(ch: string): boolean {
  const cp = ch.codePointAt(0) ?? 0;
  return cp >= BLOCK && cp <= SYLLABLE_END && !UNASSIGNED.has(cp) && ((cp - BLOCK) >> 3) < ROW_CONSONANT.length;
}

export function parse(ch: string): Syllable | null {
  if (!isSyllable(ch)) return null;
  const off = (ch.codePointAt(0) as number) - BLOCK;
  const row = off >> 3;
  const order = off & 7;
  return { char: ch, row, order, consonant: ROW_CONSONANT[row], labio: LABIO_ROWS.has(row) };
}

export function compose(row: number, order: number): string | null {
  if (row < 0 || row >= ROW_CONSONANT.length || order < 0 || order > 7) return null;
  const ch = String.fromCodePoint(BLOCK + row * 8 + order);
  return isSyllable(ch) ? ch : null;
}

/** Same consonant, another vowel order (ቀ, 5 → ቅ). */
export function withOrder(ch: string, order: number): string | null {
  const s = parse(ch);
  return s ? compose(s.row, order) : null;
}

/** Split a string into user-perceived characters (all Ethiopic syllables are single code points). */
export function chars(s: string): string[] {
  return Array.from(s.normalize("NFC"));
}
