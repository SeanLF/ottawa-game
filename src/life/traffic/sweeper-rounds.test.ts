import assert from "node:assert/strict";
import { test } from "node:test";
import rules from "../../place/nature/winter/winter.json" with { type: "json" };
import { heated, longest, out, room, speed, worth } from "./sweeper-rounds.ts";

const row = (id: string) => rules.rounds.find((r) => r.id === id) ?? assert.fail(id);
test("pavement ploughs belong to today, electric sweepers to the car-free city, and both to the snow", () => {
  assert.ok(out(row("tractor"), 1, false) > 0 && out(row("sweeper"), 1, true) > 0);
  assert.equal(out(row("tractor"), 1, true) + out(row("sweeper"), 1, false), 0);
  for (const r of rules.rounds) assert.equal(out(r, 0, r.dream), 0, `${r.id} in summer`);
});
test("a machine stops short of a person and is at full pace when the way is free", () => {
  for (const r of rules.rounds) {
    assert.equal(speed(r, r.stop), 0);
    assert.equal(speed(r, 99), r.pace);
    assert.ok(speed(r, (r.stop + r.slow) / 2) < r.pace);
  }
});
test("a path not cleared for long wins over going straight on along one just cleared", () => {
  assert.ok(worth(0, 9999, 0) > worth(1, 5, 1));
});
test("about the asked share of ways is heated, and each way always gives the same answer", () => {
  const n = Array.from({ length: 4000 }, (_, k) => heated(0.35, k));
  assert.ok(Math.abs(n.filter(Boolean).length / 4000 - 0.35) < 0.04);
  assert.deepEqual(
    n,
    Array.from({ length: 4000 }, (_, k) => heated(0.35, k)),
  );
});
test("crossing a street is one short stretch of roadway; walking along it is a long one", () => {
  const way = (from: number, to: number) => Array.from({ length: 60 }, (_, s) => s >= from && s < to);
  assert.ok(longest(way(20, 34)) <= rules.beat.crossing);
  assert.ok(longest(way(5, 55)) > rules.beat.crossing);
  assert.equal(longest([]), 0);
});
test("the room people leave covers every corner of a machine, and reaches ahead only while it drives", () => {
  const m = { rear: -1.72, front: 2.1, wide: 1.52 },
    inside = (v: number, a: number, b: number) => room({ ...m, v }).some(([d, r]) => Math.hypot(a - d, b) < r);
  for (const v of [0, 1.7])
    for (let a = m.rear; a <= m.front; a += 0.1)
      for (const b of [-0.76, 0, 0.76])
        assert.ok(
          inside(v, a, b) || Math.abs(a - m.rear) < 0.35 || Math.abs(a - m.front) < 0.35,
          `${a.toFixed(1)}, ${b}`,
        );
  assert.ok(inside(1.7, m.front + 2, 0) && !inside(0, m.front + 2, 0));
});
