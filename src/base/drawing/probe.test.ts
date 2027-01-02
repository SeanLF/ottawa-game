import assert from "node:assert/strict";
import test from "node:test";
import { probing, STEPS, stepAt, sums } from "./probe.ts";

test("it waits until the city has settled, leaves out each part twice, and then plays on as before", () => {
  assert.equal(stepAt(3), null);
  const seen = Array.from({ length: 1200 }, (_, k) => stepAt(k / 10)).flatMap((s) => (s?.counts ? [s.step] : []));
  assert.deepEqual(new Set(seen), new Set(STEPS));
  assert.equal(seen.filter((s, k) => s !== seen[k - 1]).length, STEPS.length * 2);
  assert.equal(stepAt(119), null);
});
test("one slow frame does not move the middle", () => {
  assert.deepEqual(sums([10, 11, 900].map((ms) => ({ step: "all", ms }))), { all: [11, 900] });
});
test("a tablet that runs well is left alone, a slow one tells once what costs what", () => {
  const runs = (ms: number) => {
    const p = probing({ asked: false, minds: true }),
      told = [];
    for (let t = 0; t < 120; t += ms / 1000) {
      p.step(t, ms, true);
      const one = p.told();
      if (one) told.push(one);
    }
    return told;
  };
  assert.equal(runs(16).length, 0);
  assert.equal(runs(200).length, 1);
  assert.deepEqual(Object.keys(runs(200)[0]).sort(), [...STEPS].sort());
});
test("what is asked for from outside is left out until something else is asked", () => {
  const probe = probing({ asked: false, minds: false });
  probe.wish("shade");
  assert.deepEqual([probe.lacks("shade"), probe.lacks("crowd")], [true, false]);
  probe.wish("no such part");
  assert.equal(probe.lacks("shade"), false);
});
