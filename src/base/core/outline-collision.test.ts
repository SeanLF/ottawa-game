import assert from "node:assert/strict";
import { test } from "node:test";
import { offPosts } from "./body-collision.ts";
import settings from "./hull-slicing.json" with { type: "json" };
import type { Hull } from "./hull-slicing.ts";
import { cored, type Outlined, outlined, resolved, type Stood } from "./outline-collision.ts";

const { body: BODY } = settings,
  HIGH = { bottom: 0, top: 1 };
const block = (out: number, side: number, deep: number, wide: number): Hull => ({
  ...HIGH,
  ring: [
    [out + deep / 2, side - wide / 2],
    [out + deep / 2, side + wide / 2],
    [out - deep / 2, side + wide / 2],
    [out - deep / 2, side - wide / 2],
  ],
});
const thing = (x: number, y: number, hulls: Hull[], more: Partial<Outlined> = {}): Outlined => ({
  x,
  y,
  turn: 0,
  base: 0,
  wide: 1,
  deep: 1,
  tall: 1,
  reach: 4,
  hulls: () => hulls,
  live: () => true,
  ...more,
});
const held = (...all: Outlined[]) => {
  const store = outlined();
  for (const one of all) store.add(one);
  return (x: number, y: number, level: Parameters<typeof offPosts>[4] = { floor: 0, up: 0, high: 1.7 }) =>
    offPosts(store.posts(x, y, 1.6), x, y, BODY, level);
};
const round = ([x, y]: readonly number[]): number[] => [x, y].map((v) => Math.round(v * 100) / 100 + 0);

test("he stops his own width before each side and slides along it", () => {
  const at = held(thing(0, 0, [block(0, 0, 2, 4)]));
  assert.deepEqual(round(at(1.2, 0.7)), [1.32, 0.7]);
  assert.deepEqual(round(at(1.4, 0.7)), [1.4, 0.7]);
  assert.deepEqual(round(at(0.4, 2.1)), [0.4, 2.32]);
});
test("an outline turns, stretches and moves with its thing", () => {
  const at = held(thing(10, 20, [block(0, 0, 1, 1)], { turn: Math.PI / 2, deep: 4, wide: 2 }));
  assert.deepEqual(round(at(10, 22.1)), [10, 22.32]);
  assert.deepEqual(round(at(11.1, 20)), [11.32, 20]);
});
test("he goes over what is lower and under what is higher than he is", () => {
  const at = held(thing(0, 0, [{ ...block(0, 0, 2, 2), bottom: 0.4, top: 1 }]));
  assert.deepEqual(at(0.9, 0, { floor: 0, up: 1.1, high: 1.7 }), [0.9, 0]);
  assert.deepEqual(at(0.9, 0, { floor: -3, up: 0, high: 1.7 }), [0.9, 0]);
});
test("inside an outline he comes out on the nearest free side", () => {
  const long = thing(0, 0, [block(0, 0, 2, 6)]),
    wall = thing(1.6, 0, [block(0, 0, 1, 6)]);
  assert.deepEqual(round(held(long)(0.5, 0)), [1.34, 0]);
  assert.deepEqual(round(held(long, wall)(0.5, 0)), [-1.34, 0]);
});
test("from every place in a crowd of outlines he is soon out and stays there", () => {
  const all = [0, 1, 2, 3].flatMap((i) =>
      [0, 1, 2].map((j) => thing(i * 1.3, j * 1.1, [block(0, 0, 1, 1)], { turn: i * 0.4 + j })),
    ),
    at = held(...all);
  for (let x = -0.5; x < 4.5; x += 0.13)
    for (let y = -0.5; y < 3; y += 0.13) {
      let [px, py] = at(x, y);
      for (let k = 0; k < 12; k += 1) [px, py] = at(px, py);
      const [qx, qy] = at(px, py);
      assert.ok(
        Math.hypot(qx - px, qy - py) < 0.05,
        `${x.toFixed(2)} ${y.toFixed(2)} moves ${Math.hypot(qx - px, qy - py)}`,
      );
      assert.ok(
        all.every(({ x: ox, y: oy }) => Math.hypot(px - ox, py - oy) > 0.5),
        `${x.toFixed(2)} ${y.toFixed(2)} stays in`,
      );
    }
});
test("what is not ready, gone or dropped stops nobody", () => {
  const store = outlined(),
    one = thing(0, 0, [block(0, 0, 1, 1)]);
  let ready = false,
    live = true;
  store.add({ ...one, hulls: () => (ready ? one.hulls() : null), live: () => live });
  assert.equal(store.posts(0.6, 0, 1).length, 0);
  ready = true;
  assert.ok(store.posts(0.6, 0, 1).length > 0);
  live = false;
  assert.equal(store.posts(0.6, 0, 1).length, 0);
  const other = outlined();
  other.add(one);
  other.drop(one);
  assert.equal(other.posts(0.6, 0, 1).length, 0);
});
const INDOORS = { wide: 0.25, exit: 0.15, pinch: 0.15, sideways: 0.15 },
  entry = (one: Outlined): Stood => ({ x: one.x, y: one.y, z: one.base, r: one.reach, slides: true, outline: one }),
  indoors =
    (...all: Outlined[]) =>
    (x: number, y: number): [number, number] =>
      offPosts(resolved(all.map(entry), x, y, 1, INDOORS), x, y, INDOORS.wide, { floor: 0, up: 0, high: 1.7 });
test("between two rows of seats he goes sideways, and a gap narrower than that holds him", () => {
  const row = (x: number): Outlined => thing(x, 0, [block(0, 0, 1, 6)]),
    wide = indoors(row(0), row(1.36)),
    narrow = indoors(row(0), row(1.2));
  let y = -3.4,
    x = 0.68;
  for (let k = 0; k < 200; k += 1) [x, y] = wide(x, y + 0.04);
  assert.ok(y > 3.4, `he stops at ${y}`);
  y = -3.4;
  x = 0.6;
  for (let k = 0; k < 200; k += 1) [x, y] = narrow(x, y + 0.04);
  assert.ok(y < -3, `he comes to ${y}`);
});
test("beside one thing he keeps his whole width", () => {
  const flat = indoors(thing(0, 0, [block(0, 0, 1, 2), block(0, 1, 1, 1)])),
    nook = indoors(thing(0, 0, [block(0, 0, 1, 2), block(1, -1.5, 3, 1)]));
  assert.ok(flat(0.55, 0.4)[0] > 0.73);
  let [x, y] = [0.9, -0.5];
  for (let k = 0; k < 40; k += 1) [x, y] = nook(x - 0.02, y - 0.02);
  assert.ok(x > 0.7 && y > -0.8, `he ends at ${x}, ${y}`);
});
test("the crowd meets circles inside the outline of what is near, and every other post as it is", () => {
  const post = { x: 1, y: 0, z: 0, r: 0.2 },
    met = cored([post, entry(thing(0, 0, [block(0, 0, 1, 3)])), entry(thing(40, 0, [block(0, 0, 1, 3)]))], 1, 0);
  assert.ok(met.includes(post) && met.length > 2);
  for (const { x, y, r } of met.slice(1)) assert.ok(Math.abs(x) + r <= 0.5001 && Math.abs(y) + r <= 1.5001);
});
