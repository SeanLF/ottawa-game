import assert from "node:assert/strict";
import { test } from "node:test";
import towers from "./bake-towers.json" with { type: "json" };
import { bridgesOf, stackOf, type Tower } from "./tower-geometry.ts";

const all = towers as Tower[];
test("every tower begins on a real roof, well over the heads of people, and stays between 100 and 400 m", () => {
  for (const t of all) {
    assert.ok(t[5] - t[6] >= 6, `${t}`);
    assert.ok(t[7] >= 100 && t[7] <= 400, `${t}`);
    assert.ok(
      stackOf(t).every((p) => p.z >= t[5] - 0.01),
      `${t}`,
    );
  }
});
test("the blocks of a tower follow each other upwards without a gap, and stay over their own building", () => {
  for (const t of all)
    for (const p of stackOf(t)) {
      assert.ok(p.w > 0 && p.d > 0 && p.h > 0, `${t}`);
      const x = p.x - t[0],
        y = p.y - t[1],
        u = Math.abs(x * Math.cos(t[2]) + y * Math.sin(t[2])),
        v = Math.abs(y * Math.cos(t[2]) - x * Math.sin(t[2]));
      assert.ok(u + p.w / 2 <= t[3] * 0.63 + 2 && v + p.d / 2 <= t[4] * 0.63 + 2, `${t} ${u} ${v} ${p.w} ${p.d}`);
    }
});
test("no tower stands beside Parliament, the War Memorial, the Château or the cathedral", () => {
  for (const [x, y] of [
    [-242, 491],
    [-122, 498],
    [-49, 443],
    [-306, 292],
    [95, 374],
    [126, 546],
    [38, 1014],
  ])
    for (const t of all) assert.ok(Math.hypot(t[0] - x, t[1] - y) > 75, `${t}`);
});
test("a bridge ends in two towers, over their roofs and under their tops, and no tower has more than two", () => {
  const used = new Map<Tower, number>();
  for (const b of bridgesOf(all)) {
    const ends = [-1, 1].map((s) =>
      all.reduce((p, q) =>
        Math.hypot(q[0] - b.x - (s * Math.cos(b.turn) * b.w) / 2, q[1] - b.y - (s * Math.sin(b.turn) * b.w) / 2) <
        Math.hypot(p[0] - b.x - (s * Math.cos(b.turn) * b.w) / 2, p[1] - b.y - (s * Math.sin(b.turn) * b.w) / 2)
          ? q
          : p,
      ),
    );
    for (const t of ends) {
      used.set(t, (used.get(t) ?? 0) + 1);
      assert.ok(b.z >= t[5] && b.z + b.h < t[6] + t[7], `${t}`);
    }
  }
  assert.ok(used.size > 10 && [...used.values()].every((n) => n <= 2));
});

test("the front raises each tower as a unit and each bridge from both ends", () => {
  for (const t of all)
    for (const p of stackOf(t)) {
      assert.deepEqual(p.anchors, [t[0], t[1], t[0], t[1]]);
    }
  for (const b of bridgesOf(all)) {
    const [ax, ay, bx, by] = b.anchors;
    assert.ok(Math.abs(Math.hypot(ax - bx, ay - by) - b.w) < 1e-6);
  }
});
