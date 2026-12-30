import assert from "node:assert/strict";
import { test } from "node:test";
import raw from "./rides.json" with { type: "json" };
import { chooseOut, coasts } from "./getout.ts";

const W = "wheels",
  F = "feet",
  B = "boat",
  P = "passenger",
  S = "swing",
  T = "seat";
test("leaving a ride follows the speed, the second press, the water and the air", () => {
  const rows: [string, number, boolean, boolean, boolean, string][] = [
    [F, 12, false, false, false, "as now"],
    [W, 2, false, false, false, "steps out"],
    [W, 12, false, false, false, "brakes"],
    [W, 12, true, false, false, "jumps"],
    [B, 12, false, true, false, "brakes"],
    [B, 12, true, true, false, "jumps"],
    [B, 2, false, true, false, "steps out"],
    [W, 12, false, false, true, "as now"],
    [P, 12, false, false, false, "as now"],
    [S, 12, false, false, false, "as now"],
    [T, 12, false, false, false, "as now"],
  ];
  for (const [kind, speed, pressed, water, air, want] of rows)
    assert.equal(chooseOut(kind, speed, pressed, water, air), want, `${kind} ${speed} ${pressed} ${water} ${air}`);
});
test("an empty ride slows by its own roll and drag and comes to rest", () => {
  const rows = Object.entries(raw).filter(([id]) => id !== "walk") as [string, { roll: number; drag: number }][];
  for (const [id, row] of rows) {
    let v = 16,
      far = 0;
    for (let k = 0; k < 600 * 120 && v > 0; k += 1) {
      v = coasts(v, row, 1 / 120);
      far += v / 120;
    }
    assert.equal(v, 0, id);
    assert.ok(far > 0 && far < 2000, `${id} rolled ${far.toFixed(1)} m`);
  }
});
