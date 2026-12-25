import assert from "node:assert/strict";
import test from "node:test";
import type { Put } from "./furnish.ts";
import type { Guest } from "./guests.ts";
import { tillAt } from "./till.ts";

const till = (turn: number, id = "till"): Put => ({ id, x: 10, y: 20, z: 5, turn, r: 0.5, w: 1, d: 0.6 });
const at = (turn: number, out: number, side = 0): { x: number; y: number } => ({ x: 10 + Math.cos(turn) * out - Math.sin(turn) * side, y: 20 + Math.sin(turn) * out + Math.cos(turn) * side });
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
test("a customer in line is not the one who serves", () => { assert.equal(tillAt([till(0)], [{ ...at(0, 0.9), z: 5, face: Math.PI, act: "stand", r: 0.27 }], facing(0, 1.6)), null); });
