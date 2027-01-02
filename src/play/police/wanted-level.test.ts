import assert from "node:assert/strict";
import { test } from "node:test";
import { gives, rules as limits } from "./law.ts";
import { ahead, CLEAN, did, eased, fades, type Law, pass, reason, tally, witnessed } from "./wanted-level.ts";

const wait = (law: Law, from: number, to: number, seen: (t: number) => boolean): Law => {
  for (let t = from; t <= to; t += 0.1) law = pass(law, seen(t), t, limits);
  return law;
};
test("a ride taken in front of somebody gives a leaf, one that nobody saw gives none", () => {
  assert.equal(did(CLEAN, gives.ride, true, 5, limits, "bike").leaves, 1);
  assert.equal(did(CLEAN, gives.ride, false, 5, limits, "bike"), CLEAN);
});
test("there are never more than five leaves, whatever he does", () => {
  let law = CLEAN;
  for (let k = 0; k < 40; k += 1) {
    law = did(law, Object.values(gives)[k % Object.keys(gives).length], true, k, limits);
    assert.ok(law.leaves >= 1 && law.leaves <= 5);
  }
  assert.equal(law.leaves, 5);
});
test("the reason stands there for two seconds and names what he took", () => {
  const law = did(CLEAN, gives.ride, true, 5, limits, "bike");
  assert.equal(reason(law, 6.9, limits), "Took a bike");
  assert.equal(reason(did(CLEAN, gives.ride, true, 5, limits, "e-bike"), 6, limits), "Took an e-bike");
  assert.equal(reason(law, 7.1, limits), "");
});
test("out of sight the leaves fall one by one and all of them in the end; while somebody sees him none falls", () => {
  const three: Law = { ...CLEAN, leaves: 3, hidden: 0 };
  assert.deepEqual(
    [0.5, 1.5, 2.5, 3.5].map((n) => wait(three, 0, limits.falls * n, () => false).leaves),
    [3, 2, 1, 0],
  );
  assert.equal(wait(three, 0, 300, () => true).leaves, 3);
  assert.equal(wait(three, 0, limits.falls * 1.5, (t) => Math.abs(t - limits.falls * 0.8) < 0.1).leaves, 3);
});
test("the outermost leaf fades steadily while he hides", () => {
  const law: Law = { ...CLEAN, leaves: 1, hidden: 10 };
  assert.deepEqual(
    [10, 10 + limits.falls / 2, 99].map((t) => fades(law, t, limits)),
    [0, 0.5, 1],
  );
});
test("the ring shrinks steadily while he hides, without a jump when a leaf falls, and is gone with the last leaf", () => {
  let law: Law = { ...CLEAN, leaves: limits.most, hidden: 0 },
    was = ahead(law, 0, limits);
  assert.equal(was, 1);
  for (let t = 0.1; t < limits.falls * limits.most; t += 0.1) {
    law = pass(law, false, t, limits);
    const now = ahead(law, t, limits);
    assert.ok(now < was && was - now < 0.01, `${t} ${was} ${now}`);
    was = now;
  }
  assert.ok(was < 0.01);
});
test("somebody sees what happens before their eyes, or right beside them, but not far behind their back", () => {
  const p = { x: 0, y: 0, face: 0 },
    eyes = { far: 22, close: 5 };
  assert.deepEqual(
    [
      { x: 15, y: 0 },
      { x: -3, y: 0 },
      { x: -15, y: 0 },
      { x: 40, y: 0 },
    ].map((at) => witnessed([p], at, eyes)),
    [true, true, false, false],
  );
});
test("the same person twice is one person; three of them in time are enough", () => {
  const rule = { many: 3, within: 10 };
  let { now, full } = tally<string>(new Map(), ["a", "a"], 0, rule);
  ({ now, full } = tally(now, ["a", "b"], 3, rule));
  assert.ok(!full);
  assert.ok(tally(now, ["c"], 5, rule).full);
  assert.ok(!tally(now, ["c"], 30, rule).full);
});
test("a Mountie's horse is worth more than anybody else's ride", () =>
  assert.ok(gives.horse.leaves > gives.ride.leaves));
test("when they give up two leaves go, never below none, and the time until the next one starts again", () => {
  const law: Law = { ...CLEAN, leaves: 3, since: 5, hidden: 10 };
  assert.deepEqual([eased(law, 2, 40).leaves, eased(law, 2, 40).hidden], [1, 40]);
  assert.equal(eased({ ...law, leaves: 1 }, 2, 40).leaves, 0);
});
