import assert from "node:assert/strict";
import test from "node:test";
import { type Flank, flankGround } from "./corner-ground.ts";
import type { Opening } from "./js/facade.js";

const window = (u: number): Opening => ({ kind: "window", u, y: 1, width: 1, height: 1.6 });
const door = (u: number, shop?: number): Opening => ({ kind: "door", u, y: 0, width: 1, height: 2.4, shop });
const shop: Opening = { kind: "shopfront", u: 5, y: 0.6, width: 3.4, height: 2.2, shop: 0 };
const flank = (more: Partial<Flank>): Flank => ({
  side: 3,
  width: 10,
  margin: 0.5,
  bay: 3,
  windows: [window(2), window(5), window(8)],
  doors: [],
  front: [shop],
  frontWidth: 7,
  seed: 1,
  ...more,
});
const shops = (list: Opening[]) => list.filter((o) => o.kind === "shopfront");

test("a shop turns the corner whole: the same shop from the front corner, no window behind its frame, no door on the side", () => {
  const made = flankGround(flank({ doors: [door(2, 0)] })),
    [front] = shops(made);
  assert.equal(front.shop, 0);
  assert.ok(front.u - front.width / 2 < 0.3);
  assert.ok(made.every((o) => o === front || (o.kind === "window" && o.u - o.width / 2 > front.u + front.width / 2)));
});
test("a shop that stops at the pier leaves only house windows", () => {
  const made = flankGround(flank({ seed: 3, doors: [door(5, 0)] }));
  assert.deepEqual(
    made.map((o) => o.kind),
    ["window", "window", "window"],
  );
});
test("a shop that is not at the corner does not turn it", () => {
  assert.equal(shops(flankGround(flank({ frontWidth: 12, front: [{ ...shop, u: 6 }] }))).length, 0);
});
test("a side street gets at most one house door, the one nearest the front", () => {
  const made = flankGround(flank({ front: [], doors: [door(8), door(5)] }));
  assert.deepEqual(
    made.filter((o) => o.kind === "door").map((o) => o.u),
    [5],
  );
});
test("the corner of the other side is at the far end", () => {
  const [front] = shops(flankGround(flank({ side: 1, front: [{ ...shop, u: 2 }] })));
  assert.ok(front.u + front.width / 2 > 9.7);
});
