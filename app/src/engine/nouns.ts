/**
 * Noun pronoun suffixes and accusative / construct (docs/GRAMMAR.md, "Nouns"). Only for nouns ending in a
 * 6th-order letter (ንጉሥ); other endings are left alone rather than guessed. Plurals are not generated:
 * Dillmann's attested plurals are used instead.
 */
import { chars, compose, parse } from "./fidel.ts";

export type NounForm = "my" | "your_m" | "your_f" | "his" | "her" | "our" | "your_mp" | "your_fp" | "their_m" | "their_f" | "acc" | "voc";

/** [order of the final letter, appended letters] */
const RULES: Record<NounForm, readonly [number, string]> = {
  my: [5, "የ"], your_m: [5, "ከ"], your_f: [5, "ኪ"], his: [1, ""], her: [3, ""], our: [5, "ነ"],
  your_mp: [5, "ክሙ"], your_fp: [5, "ክን"], their_m: [6, "ሙ"], their_f: [6, "ን"], acc: [0, ""], voc: [6, ""],
};

export function inflectNoun(noun: string, form: NounForm): string | null {
  const cs = chars(noun);
  const last = parse(cs[cs.length - 1] ?? "");
  if (!last || last.order !== 5) return null;
  const [ord, add] = RULES[form];
  const l = compose(last.row, ord);
  return l === null ? null : [...cs.slice(0, -1), l].join("") + add;
}

export function nounForms(noun: string): Partial<Record<NounForm, string>> {
  const out: Partial<Record<NounForm, string>> = {};
  for (const f of Object.keys(RULES) as NounForm[]) {
    const v = inflectNoun(noun, f);
    if (v) out[f] = v;
  }
  return out;
}

/** Reverse: possible (base noun, form) pairs for a surface word. */
export function unInflectNoun(word: string): { base: string; form: NounForm }[] {
  const cs = chars(word);
  const out: { base: string; form: NounForm }[] = [];
  for (const f of Object.keys(RULES) as NounForm[]) {
    const [ord, add] = RULES[f];
    const addCs = chars(add);
    if (cs.length <= addCs.length + 1) continue;
    if (addCs.length && cs.slice(cs.length - addCs.length).join("") !== add) continue;
    const stem = cs.slice(0, cs.length - addCs.length);
    const last = parse(stem[stem.length - 1]);
    if (!last || last.order !== ord) continue;
    const base6 = compose(last.row, 5);
    if (!base6) continue;
    out.push({ base: [...stem.slice(0, -1), base6].join(""), form: f });
  }
  return out;
}
