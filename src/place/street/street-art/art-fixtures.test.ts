import assert from "node:assert/strict";
import { test } from "node:test";
import { fixturesIn } from "./art-fixtures.ts";
import { boxOf, type Drawing, type Paving, type Spot } from "./art-spots.ts";

const drawings: Drawing[] = ["fish", "pencils", "tulips"].map((id) => ({
  id: `paint-${id}`,
  sort: "paint",
  metres: [4.6, 3],
  at: [0, 0, 1, 1],
}));
const way: Paving = { stone: (x, y) => 2.4 - Math.abs(y - 64 - 4 * Math.sin(x / 40)), free: () => true },
  spots: Spot[] = [["school", 64, 40, 12]],
  made = fixturesIn(0, 0, 128, drawings, spots, way);
test("a school gets one crossing of pencils that spans its way from edge to edge", () => {
  assert.deepEqual(
    made.crossings.map((c) => drawings[c.which].id),
    ["paint-pencils"],
  );
  const box = boxOf(made.crossings[0], drawings),
    ends = [-1, 1].map((p) => way.stone(box.x + box.c * p * box.w, box.y + box.s * p * box.w));
  assert.ok(
    ends.every((e) => e > -0.1 && e < 0.45),
    `${ends}`,
  );
});
test("a bench stands beside the way and looks onto it", () => {
  assert.ok(made.benches.length >= 1);
  for (const { x, y, face } of made.benches) {
    assert.ok(way.stone(x, y) < -0.4 && way.stone(x, y) > -1.2);
    assert.ok(way.stone(x + Math.cos(face), y + Math.sin(face)) > way.stone(x, y) + 0.7);
  }
});
test("nothing at the border of a block, where the next one's paving is not known, and nothing beside a stall", () => {
  const cut: Paving = {
    stone: (x, y) => (x < 0 || y < 0 || x > 128 || y > 128 ? -9 : 2.4 - Math.abs(x - 126)),
    free: () => true,
  };
  assert.deepEqual(fixturesIn(0, 0, 128, drawings, [["school", 120, 60, 2]], cut).crossings, []);
  for (const { x } of fixturesIn(0, 0, 128, drawings, [["school", 120, 60, 2]], cut).benches) assert.ok(x < 126);
  const stall = { x: 71.5, y: 66 },
    beside = fixturesIn(0, 0, 128, drawings, spots, {
      ...way,
      free: (x, y, room) => Math.hypot(x - stall.x, y - stall.y) > 1 + room,
    });
  for (const c of beside.crossings)
    for (const k of [-2, 0, 2])
      assert.ok(Math.hypot(c.x + Math.cos(c.turn) * k - stall.x, c.y + Math.sin(c.turn) * k - stall.y) > 2);
});
test("no crossing on a square, and none where no way passes", () => {
  assert.equal(fixturesIn(0, 0, 128, drawings, spots, { ...way, stone: () => 5 }).crossings.length, 0);
  assert.deepEqual(fixturesIn(0, 0, 128, drawings, [["school", 64, 0, 5]], way), { crossings: [], benches: [] });
});
