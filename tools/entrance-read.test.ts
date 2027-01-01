import assert from "node:assert/strict";
import { test } from "node:test";
import { type Entered, readEntered, wrongEntered } from "./entrance-read.ts";
import plan from "./entrance.json" with { type: "json" };

const good: Entered = {
  go: 1000,
  drawn: 1300,
  clear: 2000,
  way: 1980,
  floor: 2040,
  inside: 3500,
  bright: 0,
  bare: 0,
  frames: [[1016, 16]],
  end: 6000,
};
test("a door that opens when its hall is drawn is right", () => {
  assert.deepEqual(wrongEntered(readEntered(good), plan.most), []);
});
test("a door that looks open before he can go in, a late floor and a door that never opens are told", () => {
  const early = readEntered({ ...good, clear: 1400, bright: 580, floor: 2600 });
  assert.equal(early.waits, 580);
  assert.equal(wrongEntered(early, plan.most).length, 3);
  const never = readEntered({ ...good, way: null, floor: null, inside: null });
  assert.equal(never.way, 5000);
  assert.ok(wrongEntered(never, plan.most).some((line) => line.includes("did not get in")));
});
