/**
 * Port of pipeline/mezgebe/normalize.py. Two layers, never mixed:
 *  normalizeText(): what we STORE / SHOW (spelling untouched).
 *  searchKey():     what we INDEX / MATCH (homophones folded). Must equal the pipeline's search_gez column.
 */
import { compose, parse } from "./fidel.ts";

const WORDSPACE = "፡";
const FULLSTOP = "።";
const TOKEN_SEP = /[\s፠-፨]+/u;

/** Homophone rows for search: ሐ ኀ → ሀ, ሠ → ሰ, ዐ → አ, ፀ → ጸ. */
const ROW_FOLD: Record<number, number> = { 2: 0, 16: 0, 4: 6, 26: 20, 40: 39 };
/** After folding, 1st and 4th order of ሀ and አ are merged (ሀ → ሃ, አ → ኣ). */
const LARYNGEAL_ROWS = new Set([0, 20]);

export function normalizeText(text: string): string {
  let t = text.normalize("NFC");
  t = t.replace(/(?<=[ሀ-፿])\s*(::|:)\s*(?=[ሀ-፿]|$)/gu, (_m, c: string) => (c === "::" ? FULLSTOP : WORDSPACE));
  t = t.replace(/፡\s*፡/gu, FULLSTOP);
  t = t.replace(/[ \t ]+/gu, " ");
  return t.trim();
}

export function tokenize(text: string): string[] {
  return normalizeText(text).split(TOKEN_SEP).filter(Boolean);
}

export function foldChar(ch: string): string {
  const s = parse(ch);
  if (!s) return ch;
  const row = ROW_FOLD[s.row] ?? s.row;
  const order = LARYNGEAL_ROWS.has(row) && s.order === 0 ? 3 : s.order;
  return compose(row, order) ?? ch;
}

export function searchKey(text: string): string {
  let t = normalizeText(text).replace(/[፝-፟]/gu, "");
  t = Array.from(t).map(foldChar).join("");
  return tokenize(t).join(" ");
}
