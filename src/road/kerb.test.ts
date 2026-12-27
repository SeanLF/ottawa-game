import assert from "node:assert/strict";
import { test } from "node:test";
import { bankAt, type Near, steady } from "./kerb.ts";
import rules from "../winter/winter.json" with { type: "json" };

const clear: Near = { path: 99, beside: 99, stop: 99, hydrant: 99, wall: 99, end: 99 },
  { banks } = rules;
test("a snow bank is 30 to 90 cm high where nothing is in the way", () => {
  for (const lump of [-1, 0, 0.5, 1, 3]) {
    const h = bankAt(banks, clear, lump);
    assert.ok(h >= 0.3 && h <= 0.9 + 1e-9, `${lump}: ${h}`);
  }
});
test("no bank blocks a crossing, a walkway, a bus door, a hydrant or a doorway", () => {
  const taken: Partial<Near>[] = [
    { path: 1 },
    { beside: 0.6 },
    { stop: 5 },
    { hydrant: 1.2 },
    { wall: 0.5 },
    { end: 0 },
  ];
  for (const one of taken) assert.equal(bankAt(banks, { ...clear, ...one }, 1), 0, JSON.stringify(one));
});
test("a driveway leaves a gap, a crooked kerb point does not", () => {
  const kerb = [5, 5, 5.1, 5, 5, 9, 9.2, 5, 5, 5, 5.1, 5];
  assert.deepEqual(
    steady(kerb).map((v) => Number.isNaN(v)),
    kerb.map((v) => v > 8),
  );
});
