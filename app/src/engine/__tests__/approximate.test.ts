/** Approximate Amharic: word by word from the dictionary meanings (entries are a tiny test lexicon). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { Lexicon } from "../analyzer.ts";
import { approximateAmharic, firstMeaning } from "../approximate.ts";

const lex = new Lexicon([
  { id: 1, headword: "ብፁዕ", pos: "adj", verbType: null, gloss: "ብፁዕ", glossLang: "am" },
  { id: 2, headword: "ብእሲ", pos: "noun", verbType: null, gloss: "ወንድ፤ ሰው፤ ባል", glossLang: "am" },
  { id: 3, headword: "ቤት", pos: "noun", verbType: null, gloss: "ቤት", glossLang: "am" },
  { id: 4, headword: "ንጉሥ", pos: "noun", verbType: null, gloss: "rex", glossLang: "la" },
  { id: 5, headword: "ሖረ", pos: "verb", verbType: "I,1", gloss: "ሄደ", glossLang: "am" },
]);

test("first meaning only", () => {
  assert.equal(firstMeaning("ወንድ፤ ሰው፤ ባል"), "ወንድ");
  assert.equal(firstMeaning("ማደሪያ መኖሪያ ሥራ መሥሪያ በደንጊያ"), "ማደሪያ መኖሪያ ሥራ");
});

test("word by word, prefixes as Amharic particles", () => {
  const r = approximateAmharic("ብፁዕ ብእሲ ወበቤት", lex);
  assert.equal(r.text, "ብፁዕ ወንድ እና በቤት");
  assert.equal(r.known, 3);
});

test("a word without an Amharic meaning stays in Ge'ez, marked", () => {
  const r = approximateAmharic("ንጉሥ ብእሲ", lex);
  assert.equal(r.text, "[ንጉሥ] ወንድ");
  assert.equal(r.known, 1);
});

test("possessive suffix is shown in brackets", () => {
  const r = approximateAmharic("ቤቱ", lex);
  assert.equal(r.text, "ቤት (የሱ)");
});

test("negation joins the verb: ዘኢሖረ → ያልሄደ, ኢሖረ → አልሄደም", () => {
  assert.equal(approximateAmharic("ብእሲ ዘኢሖረ", lex).text, "ወንድ ያልሄደ");
  assert.equal(approximateAmharic("ኢሖረ", lex).text, "አልሄደም");
});
