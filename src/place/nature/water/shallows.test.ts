import assert from "node:assert/strict";
import { test } from "node:test";
import { REEDS, STEPS, STRIDE, shallows, under } from "./shallows.ts";
import rules from "./shore-edges.json" with { type: "json" };
import type { Run } from "./shore-edges.ts";

const LEVEL = 63.75,
  corner = (x: number, y: number) => [x, y, LEVEL, Math.min(-y, y + 30), 1, 0.3, 15, 15, 0.8],
  pond = new Float32Array([corner(0, 0), corner(40, 0), corner(40, -30), corner(0, -30)].flat()),
  index = new Float32Array([0, 1, 2, 0, 2, 3]);
const run = (kind: Run["kind"]): Run => ({
  kind,
  sort: 1,
  ends: 3,
  nodes: Array.from({ length: 11 }, (_, k) => ({
    x: 5 + k * 3,
    y: 0,
    ox: 0,
    oy: 1,
    top: LEVEL + 0.8,
    level: LEVEL,
    s: k * 3,
  })),
});
const rowsOf = (kind: Run["kind"]) => {
  const [rows, faces] = shallows(pond, index, [run(kind)]);
  return {
    rows: Array.from({ length: rows.length / STRIDE - 4 }, (_, k) => [
      ...rows.subarray((k + 4) * STRIDE, (k + 5) * STRIDE),
    ]),
    faces: faces.subarray(index.length),
  };
};
test("shallow water lies along steps and reeds only, a finger above the canal, and is marked", () => {
  for (const [kind, mark] of [
    ["steps", STEPS],
    ["reeds", REEDS],
  ] as const) {
    const { rows, faces } = rowsOf(kind);
    assert.ok(rows.length > 40 && faces.length > 0);
    for (const r of rows) {
      assert.ok(Math.abs(r[2] - LEVEL - rules.shallow.lift) < 1e-4);
      assert.equal(r[4], mark + 1);
      assert.ok(r[3] >= 0 && r[3] <= rules.shallow.wide + 1e-6);
    }
  }
  for (const kind of ["wall", "deck", "lilies"] as const) assert.equal(rowsOf(kind).rows.length, 0);
});
test("every face of the shallow water looks up", () => {
  for (const kind of ["steps", "reeds"] as const) {
    const [rows, faces] = shallows(pond, index, [run(kind)]);
    for (let k = index.length; k < faces.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map((n) => rows.subarray(faces[k + n] * STRIDE, faces[k + n] * STRIDE + 2));
      assert.ok((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) > 0);
    }
  }
});
test("a spot outside the water has none", () => {
  const find = under(pond, index);
  assert.equal(find(20, 4), null);
  assert.ok(find(20, -4));
});
