import assert from "node:assert/strict";
import { test } from "node:test";
import { Matrix4 } from "three";
import { things as rules } from "./rule.ts";
import { type Slab, slabs } from "./slabs.ts";
import { bodiesOf, fellsToo, flight, heaps, isTorn, kilosOf, leavesAt, type Piece, type Throws } from "./thrown.ts";

const BOX: Slab = { low: [-0.3, 0, -0.3], high: [0.3, 1, 0.3] },
  at = (x: number, y: number, slab = BOX): Piece => ({
    place: new Matrix4().makeTranslation(x, 0, -y).toArray(),
    slabs: [slab],
  }),
  EAST = { speed: 12, dx: 1, dy: 0, heavy: 1500 };
/** The edges of a post with an arm at its top, as thin triangles. */
const lamp = [0, 0, 0, 0.1, 0, 0, 0, 8, 0, 0, 7.9, 0, 0, 8, 0.1, 2.5, 8, 0];
test("a lamp with an arm is sliced, and its post stays thin", () => {
  const all = slabs(lamp, null);
  assert.equal(all.length, 3);
  assert.ok(all[0].high[0] - all[0].low[0] < 0.2 && all[2].high[0] > 2.4);
});
test("what is compact is one box", () => {
  const cube = [
    0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0, 1,
  ];
  assert.equal(slabs(cube, null).length, 1);
});
test("something light leaves a car a little faster than it drives, and something as heavy as the car much slower", () => {
  assert.ok(leavesAt(14, 1500, 32) > 14 && leavesAt(14, 1500, 32) < 16);
  assert.ok(leavesAt(14, 1500, 1500) < 10);
  assert.equal(leavesAt(2.5, Infinity, 90), 2.5);
});
test("a post in the ground bends under a slow car and is torn out by a fast one; what only stands there always goes", () => {
  assert.ok(!isTorn("bends", 5) && isTorn("bends", 14) && isTorn("falls", 1));
});
test("what falls stays in one piece, and what breaks goes apart into five at most with nothing left behind", () => {
  const all = Array.from({ length: 9 }, (_, k) => at(k, 0)),
    of = (does: "falls" | "breaks") => bodiesOf(all, 60, does, EAST, 0);
  assert.equal(of("falls").length, 1);
  const parts = of("breaks");
  assert.equal(parts.length, 5);
  assert.deepEqual(parts.flatMap((p) => p.parts).sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.ok(Math.abs(parts.reduce((sum, p) => sum + p.thing.kilos, 0) - 60) < 0.01);
  assert.deepEqual(heaps([], false), [[]]);
});
test("the blow goes the way of the ride, and meets a tall thing low", () => {
  const [{ thing }] = bodiesOf(
    [at(0, 0, { low: [-0.1, 0, -0.1], high: [0.1, 8, 0.1] })],
    190,
    "falls",
    { ...EAST, dx: 0, dy: 1 },
    0,
  );
  assert.ok(thing.speed[2] < -8 && Math.abs(thing.speed[0]) < 1e-9);
  assert.ok(thing.hit[1] < 0.6 && thing.at[1] === 4);
});
test("a blow never goes just through the middle of what stands, so nothing glides away upright", () => {
  for (const tall of [0.45, 0.85, 1, 1.2, 1.6, 3]) {
    const [{ thing }] = bodiesOf([at(0, 0, { low: [-0.3, 0, -0.3], high: [0.3, tall, 0.3] })], 40, "falls", EAST, 0);
    assert.ok(Math.abs(thing.hit[1] - thing.at[1]) > tall * 0.03, `${tall} m: ${thing.hit[1]} at ${thing.at[1]}`);
  }
});
test("a flying bin brings down a news box and never a street lamp", () => {
  assert.ok(fellsToo(kilosOf("bin"), 14, rules.news.holds / 2) && !fellsToo(kilosOf("bin"), 14, rules.lamp_town.holds));
});
test("what lies and is hit again flies from where it lay, though whoever draws it writes over that place", () => {
  let then: Parameters<Throws["throws"]>[1] = () => {};
  const lay = Float32Array.from(at(3, 0).place),
    f = flight(
      {
        throws: (_, t) => {
          then = t;
          return 0;
        },
        leaves: () => {},
      },
      [{ place: lay, slabs: [BOX] }],
      32,
      "falls",
      EAST,
      0,
    )!;
  for (const x of [4, 5, 6]) {
    then(false, Float32Array.of(x, 0.5, 0, 0, 0, 0, 1, 9, 0), 0);
    lay.set(f.places[0]);
  }
  assert.ok(Math.abs(lay[12] - 6) < 1e-6, `${lay[12]}`);
});
test("each part is drawn where its body is, and a flight without room takes back what it threw", () => {
  const told: Parameters<Throws["throws"]>[] = [],
    left: number[] = [],
    world = (room: number): Throws => ({
      throws: (...a) => (told.push(a) > room ? null : told.length - 1),
      leaves: (s) => {
        left.push(s);
      },
    });
  const f = flight(world(1), [at(3, 5)], 32, "falls", EAST, 0)!,
    [thing, then] = told[0];
  assert.deepEqual(thing.at, [3, 0.5, -5]);
  then(false, Float32Array.of(4, 0.5, -5, 0, 0, 0, 1, 9, -2), 0);
  assert.deepEqual([f.now.vx, f.now.vy], [9, 2]);
  assert.ok(Math.abs(f.places[0][12] - 4) < 1e-6 && Math.abs(f.places[0][13]) < 1e-6 && !f.lies());
  then(true, Float32Array.of(5, 0.5, -5, 0, 0, 0, 1, 0, 0), 0);
  assert.ok(f.lies());
  told.length = 0;
  assert.equal(
    flight(
      world(2),
      Array.from({ length: 4 }, (_, k) => at(k, 0)),
      60,
      "breaks",
      EAST,
      0,
    ),
    null,
  );
  assert.deepEqual(left, [0, 1]);
});
