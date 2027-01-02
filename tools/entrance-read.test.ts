import assert from "node:assert/strict";
import { test } from "node:test";
import plan from "./entrance.json" with { type: "json" };
import { type Entered, readEntered, wrongEntered, wrongVisits } from "./entrance-read.ts";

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
test("the time of the way in is judged once the computer has the shaders, whatever else is wrong also before", () => {
  const quick = readEntered(good),
    cold = readEntered({ ...good, drawn: 1700, clear: 8150, way: 8154, floor: 8290, inside: 9500, end: 11_200 });
  assert.deepEqual(wrongEntered(cold, plan.most), ["the way in opened 7154 ms after he came"]);
  assert.deepEqual(wrongVisits(cold, quick, plan.most), []);
  assert.deepEqual(wrongVisits(quick, cold, plan.most), ["the way in opened 7154 ms after he came"]);
  assert.deepEqual(wrongVisits(readEntered({ ...good, bright: 300 }), quick, plan.most), [
    "with new shaders: a bright sheet stood behind the door for 300 ms",
  ]);
  const late = readEntered({ ...good, drawn: 1700, clear: 9550, way: 9554, floor: 9690, inside: 10_900, end: 12_200 });
  assert.deepEqual(wrongVisits(late, quick, plan.most), ["with new shaders: the way in opened 8554 ms after he came"]);
  const never = readEntered({ ...good, way: null, floor: null, inside: null });
  assert.ok(wrongVisits(never, quick, plan.most).some((line) => line.includes("did not get in")));
});
