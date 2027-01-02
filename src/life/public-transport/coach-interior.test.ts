import assert from "node:assert/strict";
import { test } from "node:test";
import { type Block, HEAD, INSIDE, LID, lining, SILL } from "./coach-interior.ts";
import { CLEAR, FLOOR, seatsOf } from "./seats.ts";
import { open, spot, TRAIN, TUNNEL } from "./timetable.ts";
import { stretches, tubeOf } from "./tunnels.ts";

const bus = { room: [2.1, -9.2] as [number, number], doors: [1.42, -4.2], axles: [0, -6.55] },
  { room, right, left } = lining(bus, { nose: true, last: true, both: false, wheels: 1 });
const at = (blocks: Block[], x: number, y: number, z: number): boolean =>
  blocks.some(({ from, to }) => x >= from[0] && x <= to[0] && y >= from[1] && y <= to[1] && z >= from[2] && z <= to[2]);
test("the floor and the ceiling have no hole, and the walls only windows and doors", () => {
  for (let z = -9.1; z < 2.4; z += 0.13) {
    for (const x of [-1.1, 0, 1.1]) {
      assert.ok(at(room, x, FLOOR - 0.01, z));
      assert.ok(at(room, x, LID + 0.01, z));
    }
    assert.ok(at(room, INSIDE + 0.01, SILL - 0.2, z) && at(room, INSIDE + 0.01, HEAD + 0.1, z));
    assert.equal(
      at(room, -INSIDE - 0.01, SILL - 0.2, z),
      bus.doors.every((d) => Math.abs(z - d) > 0.64 - 0.05),
      `${z}`,
    );
  }
});
test("doors are on the right only, with nothing in the way behind them", () => {
  assert.ok(right.length > 0 && left.length === 0);
  for (const d of bus.doors) for (let x = -1; x < -0.4; x += 0.1) assert.ok(!at(room, x, 0.8, d));
  assert.ok(seatsOf(bus, true).every((s) => bus.doors.every((d) => Math.abs(s.z - d) >= CLEAR)));
});
test("the tube goes through every tunnel of a line and never touches the open track", () => {
  const book = open(
      {
        routes: ["1"],
        signs: [""],
        stops: [],
        paths: [{ at: [0, 0, 1000, 0, 1000, 0, 1000, 0], z: [0, 0, 0, 0], up: [], under: [1, 2] }],
        runs: [],
        trips: [],
      },
      TRAIN,
    ),
    path = book.path(0),
    all = stretches(path),
    { at: points, colour, index } = tubeOf(path);
  assert.equal(all.length, 1);
  for (let s = all[0][0] + 5; s < all[0][1] - 5; s += 3) assert.equal(spot(path, s).kind, TUNNEL);
  assert.equal(points.length, colour.length);
  assert.ok(index.every((k) => k < points.length / 3) && points.every(Number.isFinite));
});
