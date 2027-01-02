import assert from "node:assert/strict";
import { test } from "node:test";
import sizes from "./doors.json" with { type: "json" };
import {
  barred,
  beneath,
  facing,
  frontOf,
  inFront,
  lanes,
  opensWith,
  outOf,
  sideOf,
  sights,
  spotOf,
} from "./doorway-lanes.ts";
import type { Door, Plan, Room, Story } from "./plan.ts";

const door = (more: Partial<Door>): Door => ({
  at: [100, 200],
  out: [-0.6, 0.8],
  level: 0,
  street: 64,
  to: "Rideau Street",
  half: 3.2,
  run: 5,
  ...more,
});
const story = (level: number, floor: number, more: Partial<Story> = {}): Story => ({
  level,
  floor,
  ceiling: floor + 4,
  plates: [],
  over: [],
  holes: [],
  walls: [],
  rails: [],
  rooms: [],
  ways: [],
  ...more,
});
const plan = (doors: Door[], stories: Story[]): Plan => ({
  name: "Mall",
  half: 1.1,
  outline: [],
  look: { floor: "", floorTile: 1, ceiling: "", bulkhead: "" },
  doors,
  ramps: [],
  stories,
});
const heights = [
  ["level", 64],
  ["a ramp down", 63.4],
  ["a ramp up", 64.5],
  ["stairs up", 66.2],
] as const;

for (const [name, floor] of heights)
  test(`one walks in and out in a straight line without a jump: ${name}`, () => {
    const d = door({}),
      { lane, within } = lanes(plan([d], [story(0, floor)]));
    let z = d.street,
      was: number | null | undefined,
      crossed = 0;
    for (let out = sizes.front + 0.65; out > -d.run; out -= 0.02) {
      const [x, y] = spotOf(d, 0.3, out),
        l = lane(x, y, z);
      assert.ok(l, `no floor ${out.toFixed(2)} m from the wall`);
      const next = l.floor(x, y),
        now = within(x, y, z);
      assert.ok(Math.abs(next - z) < 0.02, `the floor jumps ${(next - z).toFixed(2)} m`);
      if (was !== undefined && now !== was) crossed += 1;
      assert.equal(now, out < sizes.front ? 0 : null);
      was = now;
      z = next;
    }
    assert.equal(crossed, 1);
    assert.ok(Math.abs(z - floor) < 0.02, `ends ${z.toFixed(2)}, the floor is ${floor}`);
  });
test("nobody walks into a door post, however they come", () => {
  const d = door({}),
    { lane } = lanes(plan([d], [story(0, 63.4)]));
  for (const side of [-1.49, -1, 0, 1.2, 1.49])
    for (const out of [1.2, 0.9, 0.2, -2]) {
      const [x, y] = spotOf(d, side, out),
        held = lane(x, y, 64 - Math.max(0, -out / 5) * 0.6)?.hold(x, y);
      assert.ok(held && Math.abs(sideOf(d, held[0], held[1])) <= sizes.open - sizes.body + 1e-9);
      assert.ok(Math.abs(outOf(d, held[0], held[1]) - out) < 1e-9, "held sideways only");
    }
});
test("a door is no door for somebody on the roof or on the floor above", () => {
  const d = door({}),
    { lane } = lanes(plan([d], [story(0, 64)]));
  const [x, y] = spotOf(d, 0, 0.5);
  assert.ok(lane(x, y, 64.4));
  assert.equal(lane(x, y, 68.6), null);
});
test("a look through a doorway finds the door, one beside it does not", () => {
  const d = door({}),
    { through } = lanes(plan([d], [story(0, 64)])),
    from = [...spotOf(d, 1, -8), 65.7] as [number, number, number];
  assert.equal(through(from, [d.out[0], d.out[1], 0])?.lane.door, d);
  assert.equal(through(from, [-d.out[0], -d.out[1], 0]), null);
  assert.equal(through([...spotOf(d, 5, -8), 65.7], [d.out[0], d.out[1], 0]), null);
  assert.equal(through(from, [d.out[0], d.out[1], 0.8]), null);
});
test("steps before a door go down from bend to bend, without a jump", () => {
  const d = door({
      at: [0, 0],
      out: [0, 1],
      street: 69,
      porch: {
        deep: 7,
        half: 2.5,
        foot: 66.5,
        bends: [
          [2, 0],
          [5.5, -2],
        ],
      },
    }),
    [l] = lanes(plan([d], [story(0, 69)])).all,
    at = (out: number): number => l.floor(0, sizes.front + out);
  assert.deepEqual([0, 2, 5.5, 7, 9].map(at), [69, 69, 67, 66.5, 66.5]);
  for (let out = 0; out < 8; out += 0.1) assert.ok(at(out) - at(out + 0.1) >= 0 && at(out) - at(out + 0.1) < 0.07);
});
test("a door shows only where no wall stands between, and shop windows are no walls", () => {
  const d = door({ at: [0, 0], out: [0, 1] }),
    room = (more: Partial<Room>): Room => ({
      name: "Shop",
      kind: "",
      group: "",
      area: 9,
      at: [0, 0],
      floor: [],
      solid: [],
      glass: [],
      front: [],
      door: null,
      shut: false,
      ...more,
    });
  const seen = (s: Partial<Story>) => {
    const p = plan([d], [story(0, 64, s)]);
    return sights(p)(lanes(p).all[0], 0, -20);
  };
  assert.equal(seen({}), true);
  assert.equal(seen({ walls: [[-9, -10, 9, -10]] }), false);
  assert.equal(seen({ rooms: [room({ glass: [[-9, -10, 9, -10]], front: [[-9, -10, 9, -10]] })] }), true);
  assert.equal(seen({ rooms: [room({ shut: true, front: [[-9, -10, 9, -10]] })] }), false);
  assert.equal(seen({ walls: [[-9, -10, 1, -10]] }), true);
});
test("a wall of the floor below never sticks up through the stairs to the street", () => {
  const d = door({ at: [0, 0], out: [0, 1], street: 66, run: 4 });
  const cut = beneath([-9, 0, 9, 0], 68, [d]);
  assert.deepEqual(
    cut.map((p) => [...p.seg.map((v) => Math.round(v * 100) / 100), p.top]),
    [
      [-9, 0, -1.5, 0, 68],
      [-1.5, 0, 1.5, 0, 65.8],
      [1.5, 0, 9, 0, 68],
    ],
  );
  assert.deepEqual(beneath([-9, -5, 9, -5], 68, [d]), [{ seg: [-9, -5, 9, -5], top: 68 }]);
  assert.deepEqual(
    beneath([-9, 0, 9, 0], 65, [d]).map((p) => p.top),
    [65],
  );
  assert.equal(beneath([1, -20, 1, 9], 68, [d]).find((p) => p.top < 66)?.seg[1], -4);
});
test("the fixed panes beside a sliding door slope towards the opening, so somebody who walks into them slides in", () => {
  const d = door({}),
    { outer } = lanes(plan([d], [story(0, 64)])),
    pieces = Array.from({ length: outer.length / 8 }, (_, k) => outer.slice(k * 8, k * 8 + 4)),
    panes = pieces.filter(([ax, ay]) => Math.abs(Math.abs(sideOf(d, ax, ay)) - sizes.open) < 0.01);
  assert.equal(panes.length, 2);
  for (const [ax, ay, bx, by] of panes) {
    const rise = outOf(d, bx, by) - outOf(d, ax, ay),
      along = Math.abs(sideOf(d, bx, by)) - Math.abs(sideOf(d, ax, ay));
    assert.ok(rise / along > 0.4 && rise / along < 1, `${rise} over ${along}`);
  }
});
test("the door of a hall or a shop gets no stops further out than its front", () => {
  for (const half of [0.9, 1.67, 4.57]) {
    const d = door({ half, open: 0.8 }),
      { outer } = lanes(plan([d], [story(0, 64)]));
    for (let k = 0; k < outer.length; k += 8)
      for (const at of [k, k + 2]) assert.ok(outOf(d, outer[at], outer[at + 1]) < sizes.front + 0.01);
  }
});
test("the clear ground before a door is a rectangle five metres out and the door half width plus forty centimetres to each side", () => {
  const d = door({}),
    at = (side: number, out: number): [number, number] => spotOf(d, side, out);
  assert.equal(inFront(d, ...at(0, 0)), true);
  assert.equal(inFront(d, ...at(0, 5)), true);
  assert.equal(inFront(d, ...at(d.half + 0.4, 4)), true);
  assert.equal(inFront(d, ...at(-(d.half + 0.4), 1)), true);
  assert.equal(inFront(d, ...at(0, -0.01)), false);
  assert.equal(inFront(d, ...at(0, 5.01)), false);
  assert.equal(inFront(d, ...at(d.half + 0.41, 2)), false);
  assert.equal(inFront(d, ...at(-(d.half + 0.41), 2)), false);
});
test("the ground beside a hall door keeps a body clear of its side wall", () => {
  const d = door({ out: [0.2331, 0.9725] }),
    at = (side: number, out: number): [number, number] => spotOf(d, side, out);
  assert.equal(inFront(d, ...at(d.half + sizes.body, 0.8)), true);
  assert.equal(inFront(d, ...at(-(d.half + sizes.body), 0.8)), true);
  assert.equal(inFront(d, ...at(d.half + sizes.body + 0.01, 0.8)), false);
  assert.equal(inFront(d, ...at(-(d.half + sizes.body + 0.01), 0.8)), false);
  assert.equal(inFront(d, ...at(d.half + sizes.body, 2)), false);
});
test("straight in front of an open door nothing of the street holds him off, and beside it the wall does", () => {
  const d = door({}),
    at = (side: number, out: number): [number, number] => spotOf(d, side, out);
  assert.equal(facing(d, ...at(0, 1.74)), true);
  assert.equal(facing(d, ...at(d.half, 1.74)), false);
  assert.equal(facing(d, ...at(0, -0.1)), false);
});

test("each door lets him in once its own storey is drawn, whatever the other storeys do", () => {
  const up = door({}),
    low = door({ at: [300, 200], level: -1 }),
    { all } = lanes(plan([up, low], [story(0, 64), story(-1, 60)])),
    letsIn = (drawn: number[]): boolean[] => {
      const open = opensWith((level) => drawn.includes(level));
      return all.map((l) => {
        const [x, y] = (open(l) ? l : barred(l)).hold(...spotOf(l.door, 0, frontOf(l.door) - 0.1));
        return outOf(l.door, x, y) < frontOf(l.door);
      });
    };
  assert.deepEqual(letsIn([]), [false, false]);
  assert.deepEqual(letsIn([0]), [true, false]);
  assert.deepEqual(letsIn([-1]), [false, true]);
  assert.deepEqual(letsIn([0, -1]), [true, true]);
});
