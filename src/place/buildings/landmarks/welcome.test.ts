import assert from "node:assert/strict";
import test from "node:test";
import { inside } from "./footprint-shapes.ts";
import { sheet } from "./mesh-sheet.ts";
import { DECKS, DOORS, FREE, floor, WALLS, welcome } from "./welcome.ts";

test("the visitor reaches the closed glazed doors across a paved forecourt", () => {
  for (const door of DOORS) {
    assert.ok(door.width > 3);
    assert.equal(door.floor, 81);
    assert.ok(WALLS.some((r) => inside(r, door.position[0], door.position[1])));
    assert.ok(Number.isFinite(door.facing));
  }
  assert.deepEqual(DECKS, []);
  assert.ok(Math.abs(floor(-300, 364) - 82) < 0.01);
  assert.ok(Math.abs(floor(-300, 370) - 81.15) < 0.01);
  assert.ok(FREE.every(([x, y]) => Number.isFinite(x + y)));
  for (const fine of [true, false]) {
    const s = sheet(-305, 380);
    welcome(s, -305, 380, fine);
    assert.ok(s.heap.solid.at.every(Number.isFinite));
    assert.ok(s.heap.solid.index.length > 0);
  }
});
