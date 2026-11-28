/** The app's search keys and transliteration must equal the pipeline's, or dictionary lookups would miss. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { normalizeText, searchKey } from "../normalize.ts";
import { searchKeyLatin, transliterate } from "../translit.ts";

const fx: { in: string; searchKey: string; normalize: string; translit: string; latKey: string }[] =
  JSON.parse(readFileSync(fileURLToPath(import.meta.resolve("./fixtures/parity.json")), "utf8"));

test(`parity with pipeline/mezgebe on ${fx.length} real words`, () => {
  const bad: string[] = [];
  for (const f of fx) {
    if (searchKey(f.in) !== f.searchKey) bad.push(`searchKey ${f.in}: ${searchKey(f.in)} != ${f.searchKey}`);
    if (normalizeText(f.in) !== f.normalize) bad.push(`normalize ${f.in}: ${normalizeText(f.in)} != ${f.normalize}`);
    if (transliterate(f.in) !== f.translit) bad.push(`translit ${f.in}: ${transliterate(f.in)} != ${f.translit}`);
    if (searchKeyLatin(transliterate(f.in)) !== f.latKey) bad.push(`latKey ${f.in}`);
  }
  assert.deepEqual(bad.slice(0, 10), []);
});
