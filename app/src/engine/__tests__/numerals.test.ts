import { test } from "node:test";
import assert from "node:assert/strict";
import { fromEthiopic, toEthiopic } from "../numerals.ts";

test("numerals match the pipeline's table", () => {
  const cases: [number, string][] = [[1, "፩"], [10, "፲"], [23, "፳፫"], [100, "፻"], [200, "፪፻"], [1100, "፲፩፻"],
    [10000, "፼"], [10100, "፼፻"], [1000000, "፻፼"], [100000000, "፼፼"]];
  for (const [n, s] of cases) { assert.equal(toEthiopic(n), s); assert.equal(fromEthiopic(s), n); }
});
test("round trip 1..20000", () => {
  for (let n = 1; n <= 20000; n++) assert.equal(fromEthiopic(toEthiopic(n)), n);
});
