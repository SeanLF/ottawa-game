import assert from "node:assert/strict";
import test from "node:test";
import { carve, fill, places, ROOM, sizes } from "./cuts.ts";

const door = (x: number) => ({ at: [x, 2] as const, out: [0, 1] as const, half: 1.5, low: 70, high: 73 }),
  open = (): number[] => sizes.filter((s) => s.w).map((_, k) => places[k].x);
test("a wall is open where a room is seen, and whole again after", () => {
  const [a, b] = [{}, {}];
  carve(a, door(1));
  carve(b, door(2));
  carve(a, door(1));
  assert.deepEqual(open(), [1, 2]);
  fill(a);
  assert.deepEqual(open(), [2]);
  fill(a);
  fill(b);
  assert.deepEqual(open(), []);
});
test("more doors than there is room for leave the first ones open", () => {
  const all = Array.from({ length: ROOM + 2 }, () => ({}));
  all.forEach((one, k) => carve(one, door(k)));
  assert.equal(open().length, ROOM);
  all.forEach(fill);
  assert.deepEqual(open(), []);
});
