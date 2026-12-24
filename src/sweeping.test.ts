import assert from "node:assert/strict";
import { test } from "node:test";
import { heated, longest, out, speed, worth } from "./sweeping.ts";
import rules from "./winter.json" with { type: "json" };

const row = (id: string) => rules.rounds.find((r) => r.id === id) ?? assert.fail(id);
test("pavement ploughs belong to today, electric sweepers to the car-free city, and both to the snow", () => {
  assert.ok(out(row("tractor"), 1, false) > 0 && out(row("sweeper"), 1, true) > 0);
  assert.equal(out(row("tractor"), 1, true) + out(row("sweeper"), 1, false), 0);
  for (const r of rules.rounds) assert.equal(out(r, 0, r.dream), 0, `${r.id} in summer`);
});
test("a machine stops short of a person and is at full pace when the way is free", () => {
  for (const r of rules.rounds) { assert.equal(speed(r, r.stop), 0); assert.equal(speed(r, 99), r.pace); assert.ok(speed(r, (r.stop + r.slow) / 2) < r.pace); }
});
test("a path not cleared for long wins over going straight on along one just cleared", () => {
  assert.ok(worth(0, 9999, 0) > worth(1, 5, 1));
});
test("about the asked share of ways is heated, and each way always gives the same answer", () => {
  const n = Array.from({ length: 4000 }, (_, k) => heated(0.35, k));
  assert.ok(Math.abs(n.filter(Boolean).length / 4000 - 0.35) < 0.04);
  assert.deepEqual(n, Array.from({ length: 4000 }, (_, k) => heated(0.35, k)));
});
test("crossing a street is one short stretch of roadway; walking along it is a long one", () => {
  const way = (from: number, to: number) => Array.from({ length: 60 }, (_, s) => s >= from && s < to);
  assert.ok(longest(way(20, 34)) <= rules.beat.crossing);
  assert.ok(longest(way(5, 55)) > rules.beat.crossing);
  assert.equal(longest([]), 0);
});
