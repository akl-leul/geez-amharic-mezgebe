import { test } from "node:test";
import assert from "node:assert/strict";
import { sm2 } from "../sm2.ts";

test("SM-2 intervals: 1 day, 6 days, then x ease", () => {
  let c = { ease: 2.5, interval: 0, reps: 0 };
  c = sm2(c, 4); assert.equal(c.interval, 1);
  c = sm2(c, 4); assert.equal(c.interval, 6);
  c = sm2(c, 4); assert.equal(c.interval, 15);
  assert.equal(c.ease, 2.5);
});
test("forgetting resets, ease never below 1.3", () => {
  let c = { ease: 1.35, interval: 30, reps: 5 };
  c = sm2(c, 0); assert.deepEqual(c, { ease: 1.3, interval: 0, reps: 0 });
  c = sm2(c, 3); assert.ok(c.ease >= 1.3);
});
