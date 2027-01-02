import assert from "node:assert/strict";
import { test } from "node:test";
import { beside, type Drawing, groupsIn, inSnow, type Paving, type Sort } from "./art-spots.ts";
import { lanternsOf } from "./lanterns.ts";

const one = (sort: Sort, id: string): Drawing => ({ id, sort, metres: [1.2, 1.2], at: [0, 0, 1, 1] });
const drawings = [
  one("game", "hopscotch"),
  one("whole", "sun"),
  one("stick", "c"),
  ...Array.from({ length: 14 }, (_, k) => one("snow", `snow-${k}`)),
  one("trace", "boots"),
  one("glow", "glow"),
];
const curve = (x: number, y: number) => 2.4 - Math.abs(y - 64 - 6 * Math.sin(x / 25)),
  street: Paving = { stone: curve, free: () => true };
const groups = Array.from({ length: 12 }, (_, k) =>
  groupsIn(
    0,
    0,
    128,
    inSnow(drawings),
    [["school", 20 + k * 8, 64, 10]],
    { stone: beside(curve), free: () => true },
    k,
  ),
).flat();
test("in winter the drawings lie in the snow beside the path, and only those made for snow", () => {
  assert.ok(groups.length > 6);
  for (const { marks } of groups)
    for (const m of marks) {
      assert.ok(curve(m.x, m.y) < 0 && curve(m.x, m.y) > -5);
      assert.ok(["snow", "trace"].includes(drawings[m.which].sort), drawings[m.which].id);
    }
});
test("ice lanterns stand in a row along the edge of the path and end in a pile", () => {
  for (const g of groups) {
    const row = lanternsOf(g, street),
      foot = row.filter((l) => !l.up);
    assert.ok(row.length >= 7 && row.length <= 15, `${row.length}`);
    for (const l of row) assert.ok(curve(l.x, l.y) < 0 && curve(l.x, l.y) > -1.6, `${curve(l.x, l.y)}`);
    foot.slice(0, -3).forEach((a, k) => {
      for (const b of foot.slice(k + 1, -3)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0.5);
    });
    assert.equal(row.length - foot.length, 1);
  }
});
test("without a free edge there are no lanterns", () => {
  assert.equal(lanternsOf(groups[0], { ...street, free: () => false }).length, 0);
});
