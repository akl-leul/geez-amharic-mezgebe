/**
 * Approximate Amharic sentence for a Ge'ez text: word by word, in Ge'ez word order.
 * Each word is analysed (grammar engine); its dictionary form gives the Amharic meaning (the short teaching gloss when
 * there is one, else the start of Kidane Wold Kifle's definition). Prefixes become Amharic particles, and person or
 * possession is added in brackets. Nothing is guessed: a word without an Amharic meaning stays in Ge'ez, marked.
 * This is a reading aid, not a translation; the screen says so.
 */
import { analyze, type Analysis, type Lexicon } from "./analyzer.ts";
import { COMMON_GEEZ_WORDS, COMMON_PHRASES } from "./commonGez.ts";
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

export interface ApproxWord { gez: string; am: string | null; note: string | null; pos?: string | null }
export interface Approximate { words: ApproxWord[]; text: string; known: number }

function wordFor(a: Analysis | undefined, token: string): ApproxWord {
  // If analysis produced an Amharic meaning, use it
  if (a && a.lemma.glossLang === "am" && a.lemma.gloss) {
    let core = firstMeaning(a.lemma.gloss);
    if (core.includes("በግዕዝ ጽሑፋት ውስጥ") && COMMON_GEEZ_WORDS[a.lemma.headword]) {
      core = COMMON_GEEZ_WORDS[a.lemma.headword].am;
    }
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
    return { gez: token, am, note: notes.filter(Boolean).join(", ") || null, pos: a.lemma.pos };
  }

  // If analysis found the lemma with a non-Amharic language (e.g. English-only mock), keep it marked
  if (a && a.lemma.glossLang && a.lemma.glossLang !== "am") {
    return { gez: token, am: null, note: null, pos: a.lemma.pos };
  }

  // If a word has no Amharic gloss in the lexicon (or has no analysis), check core Ge'ez dictionary
  if (COMMON_GEEZ_WORDS[token]) {
    return { gez: token, am: COMMON_GEEZ_WORDS[token].am, note: null, pos: COMMON_GEEZ_WORDS[token].pos };
  }

  // Check proclitic + known classical word (e.g. ወ+መጽአ -> እና መጣ, ወ+ለኪ -> እና ለአንቺ)
  for (const pre of ["ወ", "ለ", "በ", "ዘ", "እም", "ከመ", "እስከ", "ኢ"]) {
    if (token.startsWith(pre) && token.length > pre.length + 1) {
      const rest = token.slice(pre.length);
      if (COMMON_GEEZ_WORDS[rest]) {
        const preAm = PROCLITIC_AM[pre] ?? pre;
        const joined = ["ለ", "በ", "የ", "ከ"].includes(preAm) ? preAm + COMMON_GEEZ_WORDS[rest].am : `${preAm} ${COMMON_GEEZ_WORDS[rest].am}`;
        return { gez: token, am: joined, note: null, pos: COMMON_GEEZ_WORDS[rest].pos };
      }
    }
  }

  if (a && a.lemma.headword && COMMON_GEEZ_WORDS[a.lemma.headword]) {
    return { gez: token, am: COMMON_GEEZ_WORDS[a.lemma.headword].am, note: null, pos: a.lemma.pos };
  }

  return { gez: token, am: null, note: null, pos: a?.lemma.pos };
}

/**
 * Reorders a clause from Ge'ez VSO / Noun-Adj word order into natural Amharic SOV / Adj-Noun grammar.
 */
function reorderClauseToAmharic(items: { word: ApproxWord; analysis?: Analysis }[]): string[] {
  if (items.length <= 1) {
    return items.map((i) => (i.word.am ? i.word.am + (i.word.note ? ` (${i.word.note})` : "") : `[${i.word.gez}]`));
  }

  const working = [...items];

  // 1. Construct state (ሁኔታዊ ስም / አስማተ ውላጥ): Ge'ez [Noun1_construct] [Noun2] -> Amharic የ[Noun2] [Noun1]
  // e.g. "ወሉደ ሰብእ" (የ... ልጆች + ሰው) -> "የሰው ልጆች", "ወልደ ዳዊት" -> "የዳዊት ልጅ"
  for (let i = 0; i < working.length - 1; i++) {
    const cur = working[i];
    const nxt = working[i + 1];
    if (cur.word.am && nxt.word.am && cur.word.am.startsWith("የ... ")) {
      const nounBase = cur.word.am.replace(/^የ\.\.\.\s*/u, "");
      const nxtAm = nxt.word.am.startsWith("የ") ? nxt.word.am : "የ" + nxt.word.am;
      working[i] = {
        word: {
          gez: `${cur.word.gez} ${nxt.word.gez}`,
          am: `${nxtAm} ${nounBase}`,
          pos: "noun",
          note: null,
        },
      };
      working.splice(i + 1, 1);
    }
  }

  // 2. In Ge'ez, adjectives often follow the noun (ንጉሥ ኄር). In Amharic, adjectives strictly precede (ደግ ንጉሥ).
  for (let i = 0; i < working.length - 1; i++) {
    const cur = working[i];
    const nxt = working[i + 1];
    if (cur.word.pos === "noun" && nxt.word.pos === "adj") {
      working[i] = nxt;
      working[i + 1] = cur;
      i++;
    }
  }

  // 3. Ge'ez is VSO (Verb-Initial). Amharic is strictly SOV (Verb-Final).
  // If a finite main verb is at the start or middle of the clause before its subject/objects, move it to the end of the clause.
  if (working.length >= 2) {
    const verbIdx = working.findIndex(
      (it) => it.word.pos === "verb" && !it.analysis?.proclitics.includes("ዘ")
    );
    if (verbIdx >= 0 && verbIdx < working.length - 1) {
      const [verbItem] = working.splice(verbIdx, 1);
      working.push(verbItem);
    }
  }

  return working.map((i) => (i.word.am ? i.word.am + (i.word.note ? ` (${i.word.note})` : "") : `[${i.word.gez}]`));
}

export function approximateAmharic(text: string, lex: Lexicon): Approximate {
  const normalized = text.trim().replace(/[፠-፨]/gu, " ").replace(/\s+/gu, " ");
  const rawTokens = tokenize(text);
  const parsed = rawTokens.map((tok) => {
    const an = analyze(tok, lex)[0];
    return { token: tok, analysis: an, word: wordFor(an, tok) };
  });

  const words = parsed.map((p) => p.word);

  if (COMMON_PHRASES[normalized]) {
    return { words, text: COMMON_PHRASES[normalized], known: words.length };
  }

  // Split into clauses by punctuation or coordinators (ወ / እና)
  const clauses: { word: ApproxWord; analysis?: Analysis }[][] = [[]];
  for (const item of parsed) {
    if (item.token === "ወ" || item.analysis?.proclitics.includes("ወ") || /[፤፣።.?!]/u.test(item.token)) {
      if (clauses[clauses.length - 1].length > 0) {
        clauses.push([]);
      }
    }
    clauses[clauses.length - 1].push({ word: item.word, analysis: item.analysis });
  }

  const translatedClauses = clauses
    .filter((c) => c.length > 0)
    .map((c) => reorderClauseToAmharic(c).join(" "));

  const text_ = translatedClauses.join(" ");
  return { words, text: text_, known: words.filter((w) => w.am).length };
}
