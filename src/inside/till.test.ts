import assert from "node:assert/strict";
import test from "node:test";
import type { Put } from "./furnish.ts";
import type { Guest } from "./guests.ts";
import { greets, tillAt } from "./till.ts";

const till = (turn: number, id = "till"): Put => ({ id, x: 10, y: 20, z: 5, turn, r: 0.5, w: 1, d: 0.6 });
const at = (turn: number, out: number, side = 0): { x: number; y: number } => ({
  x: 10 + Math.cos(turn) * out - Math.sin(turn) * side,
  y: 20 + Math.sin(turn) * out + Math.cos(turn) * side,
});
const keeper = (turn: number, z = 5): Guest => ({ ...at(turn, -0.75, 0.1), z, face: turn, act: "stand", r: 0.27 });
const facing = (turn: number, out: number, z = 5) => ({ ...at(turn, out), z, look: turn + Math.PI });
test("he is served before a till with somebody behind it, whichever way it stands", () => {
  for (const turn of [0, 1, 2.5, -2]) {
    assert.ok(tillAt([till(turn)], [keeper(turn)], facing(turn, 1.2)));
    assert.ok(tillAt([till(turn, "counter_till")], [keeper(turn)], facing(turn, 1.2)));
    assert.equal(tillAt([till(turn)], [], facing(turn, 1.2)), null);
  }
});
test("nobody serves him from afar, behind the till, with his back to it, on another floor, or at a shelf", () => {
  assert.equal(tillAt([till(0)], [keeper(0)], facing(0, 2.4)), null);
  assert.equal(tillAt([till(0)], [keeper(0)], { ...at(0, -1), z: 5, look: 0 }), null);
  assert.equal(tillAt([till(0)], [keeper(0)], { ...facing(0, 1.2), look: 0 }), null);
  assert.equal(tillAt([till(0)], [keeper(0)], facing(0, 1.2, 10)), null);
  assert.equal(tillAt([till(0, "gondola")], [keeper(0)], facing(0, 1.2)), null);
});
test("a customer in line is not the one who serves", () => {
  assert.equal(
    tillAt([till(0)], [{ ...at(0, 0.9), z: 5, face: Math.PI, act: "stand", r: 0.27 }], facing(0, 1.6)),
    null,
  );
});
/** A till with three pieces of a bar to its left, and somebody behind the till alone. */
const bar = (turn: number, gap = 0.08): Put[] => [
  till(turn),
  ...[1, 2, 3].map(
    (k): Put => ({ ...till(turn, "bar"), ...at(turn, 0, 0.5 + gap * k + 1.8 * (k - 0.5)), w: 1.8, d: 1.27 }),
  ),
];
test("he is served along the whole counter, not only before its till", () => {
  for (const turn of [0, 1, 2.5, -2]) {
    const before = (side: number, out = 1.4) =>
      tillAt(bar(turn), [keeper(turn)], { ...at(turn, out, side), z: 5, look: turn + Math.PI });
    for (const side of [0, 1.5, 3, 5.5]) assert.ok(before(side), `${turn}: ${side}`);
    assert.equal(before(8), null);
    assert.equal(before(3, -0.8), null);
  }
});
test("the counter next door is another one: he is served by the till of the one he stands at", () => {
  const next = { ...keeper(0), ...at(0, -0.75, 4) },
    apart = [till(0), { ...till(0, "counter_hot"), ...at(0, 0, 2.6), w: 1 }, { ...till(0), ...at(0, 0, 4) }],
    joined = [till(0), { ...till(0, "bar"), ...at(0, 0, 2), w: 2.9 }, { ...till(0), ...at(0, 0, 4) }];
  assert.equal(tillAt(apart, [keeper(0)], { ...at(0, 1.2, 2.9), z: 5, look: Math.PI }), null);
  assert.equal(tillAt(joined, [keeper(0), next], { ...at(0, 1.2, 3), z: 5, look: Math.PI }), next);
  assert.equal(tillAt(joined, [next, keeper(0)], { ...at(0, 1.2, 0.8), z: 5, look: Math.PI })?.x, keeper(0).x);
});
test("whoever comes in is greeted from afar, but not behind the counter, on another floor or where nobody works", () => {
  const all = bar(1),
    far = { ...at(1, 9, 3), z: 5, look: 0 };
  assert.ok(greets(all, [keeper(1)], far));
  assert.equal(greets(all, [], far), null);
  assert.equal(greets(all, [keeper(1)], { ...far, z: 10 }), null);
  assert.equal(greets(all, [keeper(1)], { ...at(1, -1, 3), z: 5, look: 0 }), null);
});
