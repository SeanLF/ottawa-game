import assert from "node:assert/strict";
import { test } from "node:test";
import { kerbs } from "./kerb.ts";

const road = {
  ends: [0, 1] as const,
  lanes: [1, 1] as [number, number],
  long: 100,
  at: [0, 0, 50, 0, 100, 0],
  rank: 2,
  wide: 3.5,
  up: false,
};
test("his ride stands at the kerb on his side, on the right of the way it points", () => {
  for (const y of [-9, 9]) {
    const { on, spots } = kerbs([road], [0], { x: 40, y }, 30, 2);
    assert.equal(on, false);
    assert.equal(spots.length, 7);
    for (const s of spots) {
      assert.ok(Math.abs(s.y) < 3.5 - 1 && Math.sign(s.y) === Math.sign(y));
      assert.ok(
        Math.sin(s.face) * (0 - s.x) - Math.cos(s.face) * (0 - s.y) < 1e-6 || Math.cos(s.face) * -s.y > 0,
        `${s.y} ${s.face}`,
      );
    }
    assert.ok(Math.abs(spots[0].x - 40) < 1e-9);
    assert.equal(Math.sign(Math.cos(spots[0].face)), y < 0 ? 1 : -1);
  }
});
test("a one-way street is never parked against, a far or raised road is none, and he may stand on it himself", () => {
  for (const y of [-9, 9])
    assert.ok(
      kerbs([{ ...road, lanes: [2, 0] }], [0], { x: 40, y }, 30, 2).spots.every((s) => Math.cos(s.face) > 0.99),
    );
  assert.deepEqual(kerbs([road], [0], { x: 40, y: 60 }, 30, 2), { on: false, spots: [] });
  assert.deepEqual(kerbs([{ ...road, up: true }], [0], { x: 40, y: 2 }, 30, 2), { on: false, spots: [] });
  assert.equal(kerbs([road], [0], { x: 40, y: 2 }, 30, 2).on, true);
});
