import assert from "node:assert/strict";
import { test } from "node:test";
import { FULLEST, lampsIn, painted } from "./lamplight.ts";

const lamp = (x: number, y: number, z: number, reach: number): number[] => {
  const s = reach * 2;
  return [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, x, z, -y, 1];
};
const group = {
  city: 1,
  places: [...lamp(60, 60, 70, 10), ...lamp(20, 60, 70, 10)],
  tones: [1, 0.8, 0.5, 1, 1, 0.8, 0.5, 0],
};
const sheet = { x0: 0, y0: 0, wide: 40, texel: 3, low: 20, span: 120 },
  read = (into: Uint8Array, x: number, y: number) => {
    const o = (Math.floor(y / 3) * 40 + Math.floor(x / 3)) * 4;
    return { light: (into[o] / 255) ** 2 * FULLEST, high: 20 + (into[o + 3] / 255) * 120 };
  };
test("somebody under a lamp stands in its light, and further on it fades", () => {
  const into = new Uint8Array(40 * 40 * 4);
  painted(lampsIn([group], 1, []), sheet, new Float32Array(40 * 40 * 5), into);
  const [under, beside, away] = [60, 69, 84].map((x) => read(into, x, 60).light);
  assert.ok(under > 0.8 && under <= 1, `${under}`);
  assert.ok(beside < under * 0.6 && beside > away && away < 0.02, `${beside} ${away}`);
  assert.ok(Math.abs(read(into, 60, 60).high - 76.2) < 0.5, "it hangs above him, not on the ground");
});
test("a lamp that was shot is dark, and one of the other city does not shine here", () => {
  assert.equal(lampsIn([group], 1, []).length, 1);
  assert.equal(lampsIn([group], 2, []).length, 0);
});
test("the light of a shop falls on the pavement before it, not into the house", () => {
  const [l] = lampsIn([], 1, [[0, 0, 10, 0, 63]]);
  assert.deepEqual([l.x, l.y < 0], [5, true]);
});
