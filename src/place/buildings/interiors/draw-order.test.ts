import assert from "node:assert/strict";
import { test } from "node:test";
import { inOrder } from "./draw-order.ts";

const eye = { x: 0, y: 0, z: 0, look: 0 },
  spots: Record<string, { x: number; y: number; z: number }[]> = {
    "far behind": [{ x: -60, y: 0, z: 0 }],
    "one floor up": [{ x: 12, y: 0, z: 5 }],
    "far ahead": [{ x: 90, y: 0, z: 0 }],
    "down the hall": [{ x: 40, y: 5, z: 0 }],
    "to the side": [{ x: 5, y: 30, z: 0 }],
    "at his back": [{ x: -4, y: 0, z: 0 }],
    "here and behind": [
      { x: -44, y: 0, z: 0 },
      { x: 10, y: 0, z: 0 },
    ],
  },
  order = (from: typeof eye) => inOrder(Object.keys(spots), (name) => spots[name], from);

test("what he sees and what is beside him comes first, then the rest by distance, and what is behind him last", () => {
  assert.deepEqual(order(eye), {
    seen: ["at his back", "here and behind", "down the hall"],
    rest: ["one floor up", "to the side", "far ahead", "far behind"],
  });
});

test("when he turns round the order turns with him", () => {
  const { seen, rest } = order({ ...eye, look: Math.PI });
  assert.deepEqual(seen, ["at his back", "here and behind"]);
  assert.equal(rest[0], "far behind");
  assert.equal(rest.at(-1), "far ahead");
});
