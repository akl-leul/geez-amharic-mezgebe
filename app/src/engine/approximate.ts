/**
 * Approximate Amharic sentence for a Ge'ez text: word by word, in Ge'ez word order.
 * Each word is analysed (grammar engine); its dictionary form gives the Amharic meaning (the short teaching gloss when
 * there is one, else the start of Kidane Wold Kifle's definition). Prefixes become Amharic particles, and person or
 * possession is added in brackets. Nothing is guessed: a word without an Amharic meaning stays in Ge'ez, marked.
 * This is a reading aid, not a translation; the screen says so.
 */
import { analyze, type Analysis, type Lexicon } from "./analyzer.ts";
import { tokenize } from "./normalize.ts";
import type { NounForm } from "./nouns.ts";
import type { Person } from "./verbs.ts";

const PROCLITIC_AM: Record<string, string> = { ወ: "እና", ለ: "ለ", በ: "በ", ዘ: "የ", እም: "ከ", ከመ: "እንደ", እስከ: "እስከ", ኢ: "አይ" };
const ENCLITIC_AM: Record<string, string> = { ሰ: "ግን", ሂ: "ም", ኒ: "ም", ኑ: "?" };
const OWNER_AM: Partial<Record<NounForm, string>> = {
  my: "የኔ", your_m: "ያንተ", your_f: "ያንቺ", his: "የሱ", her: "የሷ", our: "የኛ",
  your_mp: "የናንተ", your_fp: "የናንተ", their_m: "የነሱ", their_f: "የነሱ",
};
const PERSON_AM: Partial<Record<Person, string>> = {
  "3fs": "እሷ", "2ms": "አንተ", "2fs": "አንቺ", "1cs": "እኔ", "3mp": "እነሱ", "3fp": "እነሱ", "2mp": "እናንተ", "2fp": "እናንተ", "1cp": "እኛ",
};

/** First meaning only: up to the first ፤ / ; / ፣ and at most `max` words. */
export function firstMeaning(gloss: string, max = 3): string {
  const first = gloss.split(/[፤;፣,።]/u)[0] ?? "";
  return first.split(/\s+/u).filter(Boolean).slice(0, max).join(" ");
}

export interface ApproxWord { gez: string; am: string | null; note: string | null }
export interface Approximate { words: ApproxWord[]; text: string; known: number }

function wordFor(a: Analysis | undefined, token: string): ApproxWord {
  if (!a || a.lemma.glossLang !== "am" || !a.lemma.gloss) return { gez: token, am: null, note: null };
  let core = firstMeaning(a.lemma.gloss);
  const notes: string[] = [];
  if (a.verb?.person && a.verb.person !== "3ms") notes.push(PERSON_AM[a.verb.person] ?? "");
  if (a.verb?.mood === "imperative") core += "!";
  if (a.noun && OWNER_AM[a.noun]) notes.push(OWNER_AM[a.noun]!);
  // Negation joins the Amharic verb: ዘ + ኢ → ያል… (ዘኢሖረ "ያልሄደ"); ኢ on a perfect → አል…ም (ኢሖረ "አልሄደም")
  let procl = a.proclitics;
  if (procl.includes("ኢ") && procl.includes("ዘ")) {
    core = "ያል" + core;
    procl = procl.filter((p) => p !== "ኢ" && p !== "ዘ");
  } else if (procl.includes("ኢ") && (a.kind === "lemma" || a.verb?.mood === "perfect") && a.lemma.pos === "verb") {
    core = "አል" + core + "ም";
    procl = procl.filter((p) => p !== "ኢ");
  }
  const pre = procl.map((p) => PROCLITIC_AM[p] ?? p);
  // ለ በ ዘ እም are Amharic prefixes too: write them joined to the word (በቤት), the others as separate words
  const joined = pre.filter((p) => ["ለ", "በ", "የ", "ከ"].includes(p)).join("");
  const separate = pre.filter((p) => !["ለ", "በ", "የ", "ከ"].includes(p));
  const post = a.enclitics.map((e) => ENCLITIC_AM[e] ?? e);
  const am = [...separate, joined + core, ...post].join(" ").replace(/ \?/u, "?");
  return { gez: token, am, note: notes.filter(Boolean).join(", ") || null };
}

export function approximateAmharic(text: string, lex: Lexicon): Approximate {
  const words = tokenize(text).map((tok) => wordFor(analyze(tok, lex)[0], tok));
  const text_ = words.map((w) => (w.am ? w.am + (w.note ? ` (${w.note})` : "") : `[${w.gez}]`)).join(" ");
  return { words, text: text_, known: words.filter((w) => w.am).length };
}
