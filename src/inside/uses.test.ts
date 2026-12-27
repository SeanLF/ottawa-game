import assert from "node:assert/strict";
import { test } from "node:test";
import { evenly, halfOf } from "./arches.ts";
import { monthsOf, staged, useIn } from "./blueprint.ts";
import { HALLS } from "./halls.ts";

const changing = HALLS.filter((h) => h.uses.length);
for (const h of changing) {
  test(`${h.name}: every month of the year has one use, and nothing waits for a use that never comes`, () => {
    assert.deepEqual(
      h.uses.flatMap((u) => u.months).sort((a, b) => a - b),
      Array.from({ length: 12 }, (_, k) => k + 1),
    );
    const known = new Set(h.uses.map((u) => u.id));
    for (const t of [...h.things, ...h.people, ...h.plants, ...h.stalls, ...h.boards, ...h.labels])
      assert.ok(t.use === undefined || known.has(t.use), t.use);
  });
  test(`${h.name}: only what belongs to the month stands there, and in each use somebody sells`, () => {
    for (const month of monthsOf(h)) {
      const now = useIn(h, month),
        s = staged(h, "today", month);
      assert.ok(s.stalls.length > 0);
      for (const t of [...s.things, ...s.people, ...s.plants, ...s.stalls, ...s.boards, ...s.labels])
        assert.ok(t.use === undefined || t.use === now);
    }
  });
  test(`${h.name}: each stall belongs to the use that it was given`, () => {
    for (const s of h.stalls) assert.ok(s.use !== undefined, s.en);
  });
}
test("a house whose use never changes is the same in every month", () => {
  const h = HALLS.find((one) => !one.uses.length);
  assert.ok(h);
  assert.deepEqual(staged(h, "today", 1), staged(h, "today", 12));
});
test("a curved roof begins at the walls, ends in its middle, and its arches stay under it", () => {
  for (const h of HALLS)
    for (const r of h.rooms) {
      const c = r.ceiling;
      if (c.kind !== "arches") continue;
      const half = halfOf(c),
        up = (v: number): number => {
          for (let k = 1; k < half.length; k += 1) {
            const [a, b] = [half[k - 1], half[k]];
            if (v <= a[0] && v >= b[0] && a[0] > b[0]) return a[1] + ((b[1] - a[1]) * (a[0] - v)) / (a[0] - b[0]);
          }
          return r.high;
        };
      assert.ok(Math.abs(half[0][0] - (r.box[3] - r.box[1]) / 2) < 0.01);
      assert.deepEqual(half.at(-1), [0, r.high]);
      assert.equal(c.chord.at(-1)?.[0], 0);
      for (const [v, z] of evenly(c.chord, 60))
        assert.ok(z < up(v), `${v.toFixed(1)}: ${z.toFixed(1)} is over the roof`);
      for (const x of c.at) assert.ok(x > r.box[0] && x < r.box[2]);
    }
});
test("a line is cut into pieces of one length", () => {
  const p = evenly(
    [
      [0, 0],
      [3, 0],
      [3, 1],
    ],
    4,
  );
  assert.deepEqual(p, [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0],
    [3, 1],
  ]);
});
