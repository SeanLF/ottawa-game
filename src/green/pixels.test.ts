import assert from "node:assert/strict";
import { test } from "node:test";
import { bleed, masked, offPaving } from "./pixels.ts";

test("clear pixels take the mean colour of the solid ones, so leaf edges do not turn dark", () => {
  const d = Uint8ClampedArray.from([10, 100, 20, 255, 30, 140, 40, 255, 0, 0, 0, 0, 90, 90, 90, 120]);
  bleed(d);
  assert.deepEqual([...d], [10, 100, 20, 255, 30, 140, 40, 255, 20, 120, 30, 0, 90, 90, 90, 120]);
});
test("a picture without solid pixels stays as it is", () => {
  const d = Uint8ClampedArray.from([1, 2, 3, 0]);
  bleed(d);
  assert.deepEqual([...d], [1, 2, 3, 0]);
});
test("the mask picture becomes the alpha of the other one", () => {
  const d = Uint8ClampedArray.from([1, 2, 3, 255, 4, 5, 6, 255]);
  masked(d, Uint8ClampedArray.from([7, 0, 0, 255, 9, 0, 0, 255]));
  assert.deepEqual([...d], [1, 2, 3, 7, 4, 5, 6, 9]);
});
test("grass keeps off Solarpunk paving and close to it, but the strip along today's road stays green", () => {
  const code = (metres: number, range: number) => Math.max(0, Math.min(255, Math.round((metres / range + 0.50196) * 255))), across = [-6, -1, -0.5, 0.3, 1], row = (values: number[], step: number) => ({ width: values.length, height: 1, data: new Uint8Array(values.flatMap((v) => [v, ...Array<number>(step - 1).fill(0)])) });
  const pave = row(across.map((v) => code(v, 3.984375)), 1), left = (lane: number) => { const lawn = new Uint8Array(5).fill(90); offPaving(lawn, 5, { pave, drive: row(across.map(() => code(lane, 15.94)), 4), kerb: 15.94 }); return [...lawn]; };
  const far = left(-6);
  assert.equal(far[0], 90); assert.ok(far[1] >= 14 && far[1] <= 18); assert.ok(far[2] < far[1] && far[2] > 0); assert.deepEqual(far.slice(3), [0, 0]);
  assert.deepEqual(left(-2), [90, 90, 90, 90, 90]);
});
