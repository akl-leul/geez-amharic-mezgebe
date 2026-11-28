/**
 * Morphological analyzer: strips clitics and suffixes, then finds the dictionary entry and the grammar of a
 * Ge'ez word. Matching is on search keys (homophones folded), like the dictionary search.
 * It never invents a lemma: every analysis points at an entry that exists in the lexicon.
 */
import { chars, compose, parse } from "./fidel.ts";
import { searchKey } from "./normalize.ts";
import { type NounForm, unInflectNoun } from "./nouns.ts";
import { allForms, conjugate, isStrong, parseStemLabels, radicalsFrom, type Mood, type Person } from "./verbs.ts";

export interface LexEntry {
  id: number;
  headword: string;
  pos: string | null;
  verbType: string | null;       // Dillmann stem labels, e.g. "I,1 II,1"
  rootHeadword?: string | null;  // stem-I headword of the root family, for radicals of derived stems
  gloss?: string | null;         // best available meaning (am > en > la)
  glossLang?: "am" | "en" | "la" | null;
}

export interface Analysis {
  lemma: LexEntry;
  surface: string;
  proclitics: string[];
  enclitics: string[];
  kind: "lemma" | "verb" | "noun-suffix" | "verb+object";
  verb?: { label: string; mood: Mood; person?: Person };
  noun?: NounForm;
  objectSuffix?: string;
  score: number;
}

/** Proclitics in the order they can stack (ወ before the others). */
const PROCLITICS = ["ወ", "ለ", "በ", "ዘ", "እም", "ከመ", "እስከ", "ኢ"] as const;
const ENCLITICS = ["ሰ", "ሂ", "ኒ", "ኑ"] as const;
const OBJECT_SUFFIXES = ["ክሙ", "ክን", "ሙ", "ን", "ኒ", "ከ", "ኪ", "ነ"] as const;

export interface VerbIndexEntry { lemma: LexEntry; label: string; mood: Mood; person?: Person }

export class Lexicon {
  private byKey = new Map<string, LexEntry[]>();
  private verbIndex: Map<string, VerbIndexEntry[]> | null = null;
  readonly entries: LexEntry[];

  constructor(entries: LexEntry[]) {
    this.entries = entries;
    for (const e of entries) {
      const k = searchKey(e.headword);
      const l = this.byKey.get(k);
      if (l) l.push(e); else this.byKey.set(k, [e]);
    }
  }

  lookup(word: string): LexEntry[] {
    return this.byKey.get(searchKey(word)) ?? [];
  }

  /** Built on first use: every generated form of every strong verb, keyed by search key. */
  verbForms(word: string): VerbIndexEntry[] {
    if (!this.verbIndex) this.verbIndex = buildVerbIndex(this.entries);
    return this.verbIndex.get(searchKey(word)) ?? [];
  }

  verbIndexSize(): number {
    if (!this.verbIndex) this.verbIndex = buildVerbIndex(this.entries);
    return this.verbIndex.size;
  }
}

export function radicalsForEntry(e: LexEntry, stem: "I" | "II" | "III" | "IV"): number[] | null {
  return radicalsFrom(e.headword, stem) ?? (e.rootHeadword ? radicalsFrom(e.rootHeadword, "I") : null);
}

/**
 * Perfect forms with a vowel ending are regular for every verb, weak ones included: from the 3ms headword (ending in
 * the 1st order) the 3fs adds ት, the 3mp puts the last letter in the 2nd order, the 3fp in the 4th (ሖረ → ሖረት, ሖሩ, ሖራ;
 * ሰምዐ → ሰምዐት, ሰምዑ, ሰምዓ). Consonant endings (ሖርኩ, ሰማዕኩ) change with weak letters, so they are not generated here.
 */
export function vowelPerfects(headword: string): [Person, string][] {
  const cs = chars(headword);
  const last = parse(cs[cs.length - 1] ?? "");
  if (!last || last.order !== 0 || cs.length < 2) return [];
  const stem = cs.slice(0, -1).join("");
  const o = (k: number) => compose(last.row, k);
  return ([["3fs", headword + "ት"], ["3mp", o(1) && stem + o(1)], ["3fp", o(3) && stem + o(3)]] as [Person, string | null][])
    .filter((x): x is [Person, string] => !!x[1]);
}

export function buildVerbIndex(entries: LexEntry[]): Map<string, VerbIndexEntry[]> {
  const idx = new Map<string, VerbIndexEntry[]>();
  const add = (k: string, item: VerbIndexEntry) => { const l = idx.get(k); if (l) l.push(item); else idx.set(k, [item]); };
  for (const e of entries) {
    const labels = parseStemLabels(e.verbType);
    const strong = labels.some((lab) => { const r = radicalsForEntry(e, lab.stem); return !!r && isStrong(r); });
    if (!strong && (labels.length || e.pos === "verb")) {
      for (const [person, form] of vowelPerfects(e.headword)) {
        add(searchKey(form), { lemma: e, label: labels[0]?.label ?? "I", mood: "perfect", person });
      }
    }
    for (const lab of labels) {
      const rad = radicalsForEntry(e, lab.stem);
      if (!rad || !isStrong(rad)) continue;
      const own = radicalsFrom(e.headword, lab.stem) !== null;
      const p = conjugate({ headword: own ? e.headword : undefined, radicals: rad, stem: lab.stem, type: lab.type });
      if (!p) continue;
      for (const f of allForms(p)) {
        const k = searchKey(f.form);
        const item = { lemma: e, label: f.label, mood: f.mood, person: f.person };
        const l = idx.get(k);
        if (l) l.push(item); else idx.set(k, [item]);
      }
    }
  }
  return idx;
}

interface Split { core: string; pro: string[]; enc: string[] }

function splits(word: string): Split[] {
  const out: Split[] = [];
  const seen = new Set<string>();
  const walk = (rest: string, pro: string[], depth: number) => {
    for (const enc of [null, ...ENCLITICS]) {
      let core = rest;
      const e: string[] = [];
      if (enc) {
        if (!core.endsWith(enc) || chars(core).length - chars(enc).length < 2) continue;
        core = core.slice(0, -enc.length);
        e.push(enc);
      }
      const key = pro.join("+") + "|" + core + "|" + e.join("+");
      if (!seen.has(key)) { seen.add(key); out.push({ core, pro, enc: e }); }
    }
    if (depth >= 3) return;
    for (const p of PROCLITICS) {
      if (rest.startsWith(p) && chars(rest).length - chars(p).length >= 2) {
        // ወ only first; ኢ only directly before the verb
        if (p === "ወ" && pro.length) continue;
        walk(rest.slice(p.length), [...pro, p], depth + 1);
      }
    }
  };
  walk(word, [], 0);
  return out;
}

/** Object-suffixed verb: strip the suffix (ቀተለኒ → ቀተለ + ኒ; ቀተሎ → ቀተለ + "him"). */
function objectSplits(core: string): { base: string; suffix: string }[] {
  const out: { base: string; suffix: string }[] = [];
  for (const s of OBJECT_SUFFIXES) {
    if (core.endsWith(s) && chars(core).length - chars(s).length >= 3) out.push({ base: core.slice(0, -s.length), suffix: s });
  }
  const cs = chars(core);
  const last = parse(cs[cs.length - 1] ?? "");
  if (last && cs.length >= 3) {
    for (const [o, suf] of [[6, "ሁ"], [3, "ሃ"]] as const) {
      if (last.order === o) {
        for (const baseOrder of [0, 5]) {           // perfect 3ms ends in ä, imperfect in ǝ
          const b = compose(last.row, baseOrder);
          if (b) out.push({ base: [...cs.slice(0, -1), b].join(""), suffix: suf });
        }
      }
    }
  }
  return out;
}

export function analyze(word: string, lex: Lexicon): Analysis[] {
  const surface = word.normalize("NFC").replace(/[፠-፨\s]/gu, "");
  if (!surface) return [];
  const out: Analysis[] = [];
  const push = (a: Analysis) => out.push(a);
  for (const { core, pro, enc } of splits(surface)) {
    const cost = pro.length + enc.length;
    for (const e of lex.lookup(core)) push({ lemma: e, surface, proclitics: pro, enclitics: enc, kind: "lemma", score: 10 - cost });
    for (const v of lex.verbForms(core)) {
      push({ lemma: v.lemma, surface, proclitics: pro, enclitics: enc, kind: "verb",
             verb: { label: v.label, mood: v.mood, person: v.person }, score: 9 - cost });
    }
    for (const { base, form } of unInflectNoun(core)) {
      for (const e of lex.lookup(base)) {
        if (e.pos && !["noun", "adj", "participle", "pron"].includes(e.pos)) continue;
        push({ lemma: e, surface, proclitics: pro, enclitics: enc, kind: "noun-suffix", noun: form, score: 7 - cost });
      }
    }
    for (const { base, suffix } of objectSplits(core)) {
      for (const v of lex.verbForms(base)) {
        push({ lemma: v.lemma, surface, proclitics: pro, enclitics: enc, kind: "verb+object",
               verb: { label: v.label, mood: v.mood, person: v.person }, objectSuffix: suffix, score: 6 - cost });
      }
    }
  }
  // best first; one analysis per (lemma, kind, grammar)
  out.sort((a, b) => b.score - a.score);
  const seen = new Set<string>();
  return out.filter((a) => {
    const k = `${a.lemma.id}|${a.kind}|${a.verb?.label}|${a.verb?.mood}|${a.verb?.person}|${a.noun}|${a.proclitics.join("")}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function isStrongEntry(e: LexEntry): boolean {
  return parseStemLabels(e.verbType).some((l) => {
    const r = radicalsForEntry(e, l.stem);
    return !!r && isStrong(r);
  });
}
