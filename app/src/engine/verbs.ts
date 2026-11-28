/**
 * Ge'ez verb generator for strong triradical verbs, following docs/GRAMMAR.md (Dillmann, Ethiopic Grammar 1907).
 * Stem labels are Dillmann's own, as printed in his Lexicon: Roman = stem (I basic, II አ-, III ተ-, IV አስተ-),
 * Arabic = type (1 ቀተለ, 2 ቀደሰ, 3 ባረከ).
 * The perfect 3ms comes from the dictionary headword whenever one exists for that stem; the rest is generated.
 * Weak roots (laryngeal, ወ, የ, identical 2nd/3rd radical) and quadriliterals are refused (null), never guessed.
 */
import { LARYNGEAL_ROWS, SEMIVOWEL_ROWS, chars, compose, parse } from "./fidel.ts";

export type StemClass = "I" | "II" | "III" | "IV";
export type VerbType = 1 | 2 | 3;
export type Person = "3ms" | "3fs" | "2ms" | "2fs" | "1cs" | "3mp" | "3fp" | "2mp" | "2fp" | "1cp";
export type Mood = "perfect" | "imperfect" | "jussive" | "imperative" | "gerund" | "infinitive";

export const PERSONS: readonly Person[] = ["3ms", "3fs", "2ms", "2fs", "1cs", "3mp", "3fp", "2mp", "2fp", "1cp"];
export const IMPERATIVE_PERSONS: readonly Person[] = ["2ms", "2fs", "2mp", "2fp"];

export interface StemLabel { stem: StemClass; type: VerbType; label: string }

export function parseStemLabels(verbType: string | null | undefined): StemLabel[] {
  const out: StemLabel[] = [];
  for (const lab of (verbType ?? "").split(/\s+/u)) {
    const m = lab.match(/^(I|II|III|IV),([123])$/u);
    if (m) out.push({ stem: m[1] as StemClass, type: Number(m[2]) as VerbType, label: lab });
  }
  return out;
}

const STEM_PREFIX: Record<StemClass, string> = { I: "", II: "አ", III: "ተ", IV: "አስተ" };

/** Radical rows from a perfect 3ms headword of the given stem, or null if not a strong triradical. */
export function radicalsFrom(headword: string, stem: StemClass): number[] | null {
  let cs = chars(headword);
  const pre = chars(STEM_PREFIX[stem]);
  if (pre.length) {
    if (cs.slice(0, pre.length).join("") !== pre.join("")) return null;
    cs = cs.slice(pre.length);
  }
  if (cs.length !== 3) return null;
  const rows = cs.map((c) => parse(c)?.row ?? -1);
  return rows.every((r) => r >= 0) ? rows : null;
}

export function isStrong(rows: number[]): boolean {
  return rows.length === 3 && rows.every((r) => !LARYNGEAL_ROWS.has(r) && !SEMIVOWEL_ROWS.has(r)) && rows[1] !== rows[2];
}

/** Orders (0-based) of R1 and R2 in each non-perfect stem shape; R3's order comes from the person ending. */
type Shape = readonly [number, number];
const IMPERFECT: Record<StemClass, Record<VerbType, Shape>> = {
  I: { 1: [0, 5], 2: [4, 5], 3: [3, 5] },     // ይቀትል ይቄድስ ይባርክ
  II: { 1: [0, 5], 2: [4, 5], 3: [3, 5] },    // ያቀትል ያቄድስ ያባርክ
  III: { 1: [0, 0], 2: [0, 0], 3: [3, 0] },   // ይትቀተል ይትቀደስ ይትባረክ
  IV: { 1: [0, 5], 2: [4, 5], 3: [3, 5] },    // ያስተቀትል ያስተቄድስ ያስተባርክ
};
const JUSSIVE: Record<StemClass, Record<VerbType, Shape>> = {
  I: { 1: [5, 5], 2: [0, 5], 3: [3, 5] },     // ይቅትል (ገብረ-type: ይግበር, see below) ይቀድስ ይባርክ
  II: { 1: [5, 5], 2: [0, 5], 3: [3, 5] },    // ያቅትል ያቀድስ ያባርክ
  III: { 1: [0, 0], 2: [0, 0], 3: [3, 0] },   // ይትቀተል …
  IV: { 1: [5, 5], 2: [0, 5], 3: [3, 5] },    // ያስተቅትል …
};
/** Generated perfect 3ms when the dictionary has no headword for that stem. */
const PERFECT_3MS: Record<StemClass, Record<VerbType, readonly [number, number, number]>> = {
  I: { 1: [0, 0, 0], 2: [0, 0, 0], 3: [3, 0, 0] },
  II: { 1: [5, 0, 0], 2: [0, 0, 0], 3: [3, 0, 0] },   // አቅተለ አቀደሰ አባረከ
  III: { 1: [0, 5, 0], 2: [0, 0, 0], 3: [3, 0, 0] },  // ተቀትለ ተቀደሰ ተባረከ
  IV: { 1: [0, 0, 0], 2: [0, 0, 0], 3: [3, 0, 0] },   // አስተቀተለ አስተቀደሰ አስተባረከ
};

const IMPF_PREFIX: Record<StemClass, Record<Person, string>> = {
  I: { "3ms": "ይ", "3fs": "ት", "2ms": "ት", "2fs": "ት", "1cs": "እ", "3mp": "ይ", "3fp": "ይ", "2mp": "ት", "2fp": "ት", "1cp": "ን" },
  II: { "3ms": "ያ", "3fs": "ታ", "2ms": "ታ", "2fs": "ታ", "1cs": "ኣ", "3mp": "ያ", "3fp": "ያ", "2mp": "ታ", "2fp": "ታ", "1cp": "ና" },
  III: { "3ms": "ይት", "3fs": "ትት", "2ms": "ትት", "2fs": "ትት", "1cs": "እት", "3mp": "ይት", "3fp": "ይት", "2mp": "ትት", "2fp": "ትት", "1cp": "ንት" },
  IV: { "3ms": "ያስተ", "3fs": "ታስተ", "2ms": "ታስተ", "2fs": "ታስተ", "1cs": "ኣስተ", "3mp": "ያስተ", "3fp": "ያስተ", "2mp": "ታስተ", "2fp": "ታስተ", "1cp": "ናስተ" },
};
/** Order of the last radical for each person in imperfect / jussive / imperative. */
const FINAL: Record<Person, number> = { "3ms": 5, "3fs": 5, "2ms": 5, "2fs": 2, "1cs": 5, "3mp": 1, "3fp": 3, "2mp": 1, "2fp": 3, "1cp": 5 };
/** Perfect endings: [order of last radical, appended letters, consonant-initial?]. */
const PERFECT_END: Record<Person, readonly [number, string, boolean]> = {
  "3ms": [0, "", false], "3fs": [0, "ት", false], "2ms": [5, "ከ", true], "2fs": [5, "ኪ", true],
  "1cs": [5, "ኩ", true], "3mp": [1, "", false], "3fp": [3, "", false], "2mp": [5, "ክሙ", true],
  "2fp": [5, "ክን", true], "1cp": [5, "ነ", true],
};
/** Gerund endings on the last radical. */
const GERUND_END: Record<Person, readonly [number, string]> = {
  "3ms": [6, ""], "3fs": [3, ""], "2ms": [0, "ከ"], "2fs": [0, "ኪ"], "1cs": [5, "የ"],
  "3mp": [6, "ሙ"], "3fp": [6, "ን"], "2mp": [0, "ክሙ"], "2fp": [0, "ክን"], "1cp": [0, "ነ"],
};

function letter(row: number, order: number): string | null {
  return compose(row, order);
}
function joinOrNull(parts: (string | null)[]): string | null {
  return parts.some((p) => p === null) ? null : parts.join("");
}

export interface VerbInput {
  /** Dillmann headword for this stem (perfect 3ms), if the dictionary has one. */
  headword?: string;
  /** Radical rows (from the stem's own headword, or from the root family's stem-I headword). */
  radicals: number[];
  stem: StemClass;
  type: VerbType;
}

export interface Paradigm {
  label: string;
  perfect: Record<Person, string | null>;
  imperfect: Record<Person, string | null>;
  jussive: Record<Person, string | null>;
  imperative: Partial<Record<Person, string | null>>;
  gerund?: Record<Person, string | null>;
  infinitive?: string[];
}

function perfect3ms(v: VerbInput): string | null {
  if (v.headword) return v.headword.normalize("NFC");
  const [o1, o2, o3] = PERFECT_3MS[v.stem][v.type];
  const [r1, r2, r3] = v.radicals;
  return joinOrNull([STEM_PREFIX[v.stem], letter(r1, o1), letter(r2, o2), letter(r3, o3)]);
}

function perfectOf(v: VerbInput, p: Person): string | null {
  const base = perfect3ms(v);
  if (!base) return null;
  const cs = chars(base);
  const [ord, add, consonantal] = PERFECT_END[p];
  const last = parse(cs[cs.length - 1]);
  if (!last) return null;
  const head = cs.slice(0, -1);
  if (consonantal && head.length) {
    // before a consonant ending, a vowelless penultimate radical takes ä (ተቀትለ → ተቀተልከ, ገብረ → ገበርከ)
    const pen = parse(head[head.length - 1]);
    if (pen && pen.order === 5) head[head.length - 1] = letter(pen.row, 0) ?? head[head.length - 1];
  }
  return joinOrNull([...head, letter(last.row, ord), add]);
}

/** ገብረ-type I,1 verbs (perfect C1 C6 C1) have jussive/imperative with a: ይግበር, ግበር. */
function isGabraType(v: VerbInput): boolean {
  if (v.stem !== "I" || v.type !== 1 || !v.headword) return false;
  const cs = chars(v.headword);
  return cs.length === 3 && parse(cs[1])?.order === 5;
}

function stemBody(v: VerbInput, shape: Shape, finalOrder: number): string | null {
  const [r1, r2, r3] = v.radicals;
  return joinOrNull([letter(r1, shape[0]), letter(r2, shape[1]), letter(r3, finalOrder)]);
}

function jussiveShape(v: VerbInput): Shape {
  return isGabraType(v) ? [5, 0] : JUSSIVE[v.stem][v.type];
}

export function conjugate(v: VerbInput): Paradigm | null {
  if (!isStrong(v.radicals)) return null;
  const label = `${v.stem},${v.type}`;
  const mk = () => ({}) as Record<Person, string | null>;
  const perfect = mk(), imperfect = mk(), jussive = mk();
  const imperative: Partial<Record<Person, string | null>> = {};
  for (const p of PERSONS) {
    perfect[p] = perfectOf(v, p);
    const pre = IMPF_PREFIX[v.stem][p];
    const ib = stemBody(v, IMPERFECT[v.stem][v.type], FINAL[p]);
    imperfect[p] = ib === null ? null : pre + ib;
    const jb = stemBody(v, jussiveShape(v), FINAL[p]);
    jussive[p] = jb === null ? null : pre + jb;
  }
  for (const p of IMPERATIVE_PERSONS) {
    const jb = stemBody(v, jussiveShape(v), FINAL[p]);
    imperative[p] = jb === null ? null : STEM_PREFIX[v.stem] + jb;
  }
  const out: Paradigm = { label, perfect, imperfect, jussive, imperative };
  if (v.stem === "I") {
    const [r1, r2, r3] = v.radicals;
    const o1 = v.type === 3 ? 3 : 0;
    const gerund = mk();
    for (const p of PERSONS) {
      const [ord, add] = GERUND_END[p];
      gerund[p] = joinOrNull([letter(r1, o1), letter(r2, 2), letter(r3, ord), add]);
    }
    out.gerund = gerund;
    const inf = v.type === 1
      ? [joinOrNull([letter(r1, 0), letter(r2, 2), letter(r3, 5)]), joinOrNull([letter(r1, 0), letter(r2, 2), letter(r3, 6), "ት"])]
      : [joinOrNull([letter(r1, o1), letter(r2, 5), letter(r3, 6)]), joinOrNull([letter(r1, o1), letter(r2, 5), letter(r3, 6), "ት"])];
    out.infinitive = inf.filter((x): x is string => x !== null);
  }
  return out;
}

export interface VerbFormInfo { label: string; mood: Mood; person?: Person; form: string }

/** Every generated form of a paradigm, flattened (for the analyzer's reverse index). */
export function allForms(p: Paradigm): VerbFormInfo[] {
  const out: VerbFormInfo[] = [];
  const add = (mood: Mood, rec: Partial<Record<Person, string | null>> | undefined) => {
    if (!rec) return;
    for (const [person, form] of Object.entries(rec)) if (form) out.push({ label: p.label, mood, person: person as Person, form });
  };
  add("perfect", p.perfect); add("imperfect", p.imperfect); add("jussive", p.jussive);
  add("imperative", p.imperative); add("gerund", p.gerund);
  for (const f of p.infinitive ?? []) out.push({ label: p.label, mood: "infinitive", form: f });
  return out;
}
