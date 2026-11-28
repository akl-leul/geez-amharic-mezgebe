/** Analyzer behaviour on a tiny lexicon (entries are the GRAMMAR.md example words, not new data). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { Lexicon, analyze } from "../analyzer.ts";

const lex = new Lexicon([
  { id: 1, headword: "ቀተለ", pos: "verb", verbType: "I,1" },
  { id: 2, headword: "ቀደሰ", pos: "verb", verbType: "I,2" },
  { id: 3, headword: "ንጉሥ", pos: "noun", verbType: null },
  { id: 4, headword: "ተቀትለ", pos: "verb", verbType: "III,1", rootHeadword: "ቀተለ" },
  { id: 5, headword: "እግዚእ", pos: "noun", verbType: null },
]);
const first = (w: string) => analyze(w, lex)[0];

test("plain headword", () => {
  const a = first("ንጉሥ");
  assert.equal(a.lemma.id, 3); assert.equal(a.kind, "lemma");
});

test("homophone spelling still finds the entry", () => {
  assert.equal(first("ቀደሠ").lemma.id, 2);
});

test("proclitics ወ + በ and a noun suffix: ወበንጉሡ 'and by his king'", () => {
  const a = first("ወበንጉሡ");
  assert.equal(a.lemma.id, 3); assert.deepEqual(a.proclitics, ["ወ", "በ"]); assert.equal(a.noun, "his");
});

test("verb forms: imperfect, jussive, perfect 1cs", () => {
  assert.deepEqual(first("ይቀትል").verb, { label: "I,1", mood: "imperfect", person: "3ms" });
  assert.deepEqual(first("ይቅትሉ").verb, { label: "I,1", mood: "jussive", person: "3mp" });
  assert.deepEqual(first("ቀደስኩ").verb, { label: "I,2", mood: "perfect", person: "1cs" });
});

test("derived stem via its root family: ይትቀተል", () => {
  const a = first("ይትቀተል");
  assert.equal(a.lemma.id, 4); assert.equal(a.verb?.label, "III,1");
});

test("negation + verb + object suffix: ኢቀተለኒ 'he did not kill me'", () => {
  const a = analyze("ኢቀተለኒ", lex).find((x) => x.kind === "verb+object")!;
  assert.equal(a.lemma.id, 1); assert.deepEqual(a.proclitics, ["ኢ"]); assert.equal(a.objectSuffix, "ኒ");
});

test("vocative እግዚኦ 'O Lord'", () => {
  const a = first("እግዚኦ");
  assert.equal(a.lemma.id, 5); assert.equal(a.noun, "voc");
});

test("unknown word gives no analysis rather than a guess", () => {
  assert.deepEqual(analyze("ዝዝዝዝ", lex), []);
});

test("weak verb perfect with a vowel ending: ሖሩ 'they went' is ሖረ, not a noun + 'his'", () => {
  const weak = new Lexicon([
    { id: 10, headword: "ሖረ", pos: "verb", verbType: "I,1" },
    { id: 11, headword: "ሆር", pos: "noun", verbType: null },
  ]);
  const a = analyze("ሖሩ", weak)[0];
  assert.equal(a.lemma.id, 10); assert.equal(a.verb?.person, "3mp");
  assert.equal(analyze("ሖረት", weak)[0].verb?.person, "3fs");
});
