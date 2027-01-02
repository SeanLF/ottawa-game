import assert from "node:assert/strict";
import { test } from "node:test";
import { apart, boxOf, type Drawing, type Group, groupsIn, type Paving, type Sort, type Spot } from "./art-spots.ts";
import { crewOf } from "./drawing-hands.ts";

const one = (sort: Sort, metres: [number, number], id: string): Drawing => ({ id, sort, metres, at: [0, 0, 1, 1] });
const drawings: Drawing[] = [
  one("game", [1, 4], "hopscotch"),
  ...Array.from({ length: 20 }, (_, k) => one("whole", k % 3 ? [1, 1] : [2, 1], `d${k}`)),
  one("half", [1, 1], "half-d1"),
  one("scribble", [0.5, 0.5], "s1"),
  one("stick", [0.3, 0.2], "c1"),
];
const path: Paving = { stone: (_, y) => 2.6 - Math.abs((((y % 40) + 40) % 40) - 20), free: () => true };
const groups: Group[] = Array.from({ length: 40 }, (_, k) =>
    groupsIn(k, 0, 128, drawings, [["playground", k * 128 + 64, 60, 12]] satisfies Spot[], path),
  ).flat(),
  crews = groups.map((g) => ({ g, crew: crewOf(g, drawings, path) })).filter(({ crew }) => crew.length);
test("some groups have children at work, others only their drawings", () => {
  assert.ok(
    crews.length > groups.length * 0.3 && crews.length < groups.length * 0.8,
    `${crews.length} of ${groups.length}`,
  );
});
test("two or three children and one grown-up beside them", () => {
  const full = crews.filter(({ crew }) => {
    const kids = crew.filter((h) => h.role !== "parent").length;
    return kids >= 2 && kids <= 3 && crew.filter((h) => h.role === "parent").length === 1;
  });
  assert.ok(full.length >= crews.length * 0.8, `${full.length} of ${crews.length}`);
});
test("nobody kneels or stands on a drawing, and each child faces one within reach of its hand", () => {
  for (const { g, crew } of crews)
    for (const h of crew) {
      const at = (d: number) => ({
          x: h.x + Math.cos(h.face) * d,
          y: h.y + Math.sin(h.face) * d,
          c: 1,
          s: 0,
          w: 0.01,
          h: 0.01,
        }),
        on = (d: number) => g.marks.some((m) => !apart(boxOf(m, drawings), at(d), 0));
      assert.ok(!on(0) && !on(-0.4));
      if (h.role !== "parent") assert.ok(on(0.35), h.role);
    }
});
