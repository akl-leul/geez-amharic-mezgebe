/**
 * The engine against docs/GRAMMAR.md: every form in the paradigm tables there is checked here.
 * GRAMMAR.md is the reviewed specification. Change it there and this test tells you what the engine gets wrong.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { conjugate, radicalsFrom, PERSONS, type Person, type StemClass, type VerbType } from "../verbs.ts";
import { inflectNoun, type NounForm } from "../nouns.ts";

const md = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../../../docs/GRAMMAR.md"), "utf8");

/** Rows of the markdown table that follows a heading containing `marker`. */
function tableAfter(marker: string): string[][] {
  const lines = md.split(/\r?\n/u);
  const start = lines.findIndex((l) => l.startsWith("## ") && l.includes(marker));
  assert.ok(start >= 0, `heading with "${marker}" not found in GRAMMAR.md`);
  const rows: string[][] = [];
  let inTable = false;
  for (const l of lines.slice(start + 1)) {
    if (l.startsWith("## ")) break;
    if (l.startsWith("|")) {
      inTable = true;
      const cells = l.split("|").slice(1, -1).map((c) => c.trim());
      if (!cells.every((c) => /^-*$/u.test(c))) rows.push(cells);
    } else if (inTable) break;
  }
  return rows.slice(1); // drop header
}
function infinitivesAfter(marker: string): string[] {
  const sec = md.slice(md.indexOf(marker));
  const m = sec.match(/Infinitive:\s*([^\n]+)/u);
  return m ? m[1].split(/[,،]\s*/u).map((s) => s.trim()) : [];
}

const FULL: [string, string, StemClass, VerbType][] = [
  ["ቀተለ pattern", "ቀተለ", "I", 1],
  ["ገብረ pattern", "ገብረ", "I", 1],
  ["I,2 type B", "ቀደሰ", "I", 2],
  ["I,3 type C", "ባረከ", "I", 3],
];

for (const [marker, hw, stem, type] of FULL) {
  test(`full paradigm ${hw} (${marker})`, () => {
    const p = conjugate({ headword: hw, radicals: radicalsFrom(hw, stem)!, stem, type });
    assert.ok(p, "engine refused a strong verb");
    const rows = tableAfter(marker);
    assert.equal(rows.length, 10);
    for (const [person, perf, impf, juss, imper, ger] of rows) {
      const ps = person as Person;
      assert.ok(PERSONS.includes(ps));
      assert.equal(p!.perfect[ps], perf, `${hw} perfect ${ps}`);
      assert.equal(p!.imperfect[ps], impf, `${hw} imperfect ${ps}`);
      assert.equal(p!.jussive[ps], juss, `${hw} jussive ${ps}`);
      if (imper) assert.equal(p!.imperative[ps], imper, `${hw} imperative ${ps}`);
      assert.equal(p!.gerund?.[ps], ger, `${hw} gerund ${ps}`);
    }
    assert.deepEqual(p!.infinitive, infinitivesAfter(marker), `${hw} infinitive`);
  });
}

test("derived stems table", () => {
  const roots: Record<string, string> = { "1": "ቀተለ", "2": "ቀደሰ", "3": "ባረከ" };
  const rows = tableAfter("Derived stems");
  assert.equal(rows.length, 9);
  for (const [label, perf, impf, juss, imper] of rows) {
    const [stem, t] = label.split(",") as [StemClass, string];
    const rad = radicalsFrom(roots[t], "I")!;
    // generated perfect (no headword given) must match the table, as must the other moods
    const p = conjugate({ radicals: rad, stem, type: Number(t) as VerbType })!;
    assert.equal(p.perfect["3ms"], perf, `${label} perfect`);
    assert.equal(p.imperfect["3ms"], impf, `${label} imperfect`);
    assert.equal(p.jussive["3ms"], juss, `${label} jussive`);
    assert.equal(p.imperative["2ms"], imper, `${label} imperative`);
  }
});

test("noun suffix table (ንጉሥ)", () => {
  const map: Record<string, NounForm> = {
    "my": "my", "your (m)": "your_m", "your (f)": "your_f", "his": "his", "her": "her", "our": "our",
    "your (m pl)": "your_mp", "your (f pl)": "your_fp", "their (m)": "their_m", "their (f)": "their_f",
    "accusative / construct": "acc", "vocative": "voc",
  };
  const rows = tableAfter("Nouns");
  assert.equal(rows.length, 12);
  for (const [name, form] of rows) assert.equal(inflectNoun("ንጉሥ", map[name]), form, name);
});
