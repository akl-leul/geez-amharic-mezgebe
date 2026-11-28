import { test } from "node:test";
import assert from "node:assert/strict";
import { postCorrectOcrWords } from "../postCorrection.ts";
import type { SQLiteDatabase } from "expo-sqlite";

test("postCorrectOcrWords finds homophone variants and suggestions", async () => {
  const mockDb = {
    getAllAsync: async (_query: string, keys: string[]) => {
      // Mock dictionary entries
      const mockDict = [
        { headword_gez: "ቀደሰ", search_gez: "ቀደሰ" },
        { headword_gez: "ንጉሥ", search_gez: "ንጉስ" },
        { headword_gez: "ብርሃን", search_gez: "ብርሃን" },
        { headword_gez: "ብርሐን", search_gez: "ብርሃን" },
      ];
      return mockDict.filter((d) => keys.includes(d.search_gez));
    },
  } as unknown as SQLiteDatabase;

  const words = [
    { text: "ንጉስ", confidence: 65 }, // Homophone variant of ንጉሥ
    { text: "ብርሐን", confidence: 50 }, // Alternate variant of ብርሃን
    { text: "xyz", confidence: 10 },
  ];

  const results = await postCorrectOcrWords(mockDb, words);
  assert.equal(results.length, 2); // "xyz" filtered out (< 2 chars)

  const king = results.find((r) => r.original === "ንጉስ");
  assert.ok(king);
  assert.equal(king?.isKnown, true);
  assert.ok(king?.suggestions.includes("ንጉሥ"));

  const light = results.find((r) => r.original === "ብርሐን");
  assert.ok(light);
  assert.equal(light?.isKnown, true);
  assert.ok(light?.suggestions.includes("ብርሃን"));
});
