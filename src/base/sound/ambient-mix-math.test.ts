import assert from "node:assert/strict";
import { test } from "node:test";
import { calls, closest, during, struck } from "./ambient-mix-math.ts";

test("an evening that ends in the morning goes over midnight, and comes and goes slowly", () => {
  assert.equal(during(23, [20, 5]), 1);
  assert.equal(during(2, [20, 5]), 1);
  assert.equal(during(12, [20, 5]), 0);
  assert.equal(during(20.25, [20, 5]), 0.5);
  assert.equal(during(4.75, [20, 5]), 0.5);
});
test("a bell counts the hour when the clock goes over it, and is silent when somebody sets the clock", () => {
  assert.equal(struck(14.98, 15), 3);
  assert.equal(struck(11.99, 12.01), 12);
  assert.equal(struck(23.99, 0), 12);
  assert.equal(struck(15, 15), 0);
  assert.equal(struck(15, 15.02), 0);
  assert.equal(struck(9, 17), 0);
  assert.equal(struck(15.01, 14.99), 0);
});
test("a bird calls in its months and hours only, most in the first two hours, and less in the rain", () => {
  const robin = { months: [5], hours: [4, 21], every: 10 },
    at = { hour: 12, month: 5, rain: 0 };
  assert.equal(calls(robin, at, 1), 0.1);
  assert.equal(calls(robin, { ...at, month: 1 }, 1), 0);
  assert.equal(calls(robin, { ...at, hour: 2 }, 1), 0);
  assert.equal(calls(robin, { ...at, hour: 5 }, 1), 0.2);
  assert.ok(calls(robin, { ...at, rain: 1 }, 1) < 0.02);
});
test("the nearest place is found with its distance", () => {
  assert.deepEqual(closest([{ at: [0, 10] }, { at: [3, 4] }], 0, 0), { one: { at: [3, 4] }, far: 5 });
});
