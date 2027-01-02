import assert from "node:assert/strict";
import { test } from "node:test";
import { LEARNT } from "../../life/people/habits.ts";
import { actOf, personRows } from "./items-people.ts";

test("an act that a body does not have fails instead of falling back to walk", () => {
  assert.throws(() => actOf({ walk: [0, 1, 1, 0] }, "flying"), /no act flying/);
  assert.deepEqual(actOf({ walk: [0, 1, 1, 0] }), [0, 1, 1, 0]);
});
test("the elder rows ask for movements that live in the elder movement set", () => {
  const rows = personRows(),
    cane = rows.find((row) => row.id === "person:older-cane"),
    walker = rows.find((row) => row.id === "person:older-walker");
  assert.equal(cane?.act, "cane-stand");
  assert.equal(walker?.act, "rolls");
  for (const act of [cane?.act, walker?.act, "cane", "rolls"]) assert.equal(LEARNT[act ?? ""], "elder-1");
});
