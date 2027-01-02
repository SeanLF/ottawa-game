import assert from "node:assert/strict";
import { test } from "node:test";
import type { Signals } from "./shape-catalogue.ts";
import { FRONTS, signalParts } from "./signals.ts";

const EAST = 0,
  NORTH = Math.PI / 2,
  corner: Signals = {
    poles: [
      [0, 0, 0],
      [20, 0, 0],
    ],
    beams: [
      [0, NORTH, 6],
      [1, NORTH, 6],
    ],
    heads: [[0, 6, NORTH, 5.8, EAST, 3, 0, 0]],
  };
const named: Signals = { ...corner, names: [[0, 4.8, NORTH, 5.5, EAST, 1.4, "Laurier"]], dark: [1] };
test("the name plate hangs on its arm, looks at the same cars as the lamp and carries the name", () => {
  const parts = signalParts(named),
    plate = parts.find((p) => p.shape === "arm_plate"),
    lamp = parts.find((p) => p.shape === "signal_head");
  assert.ok(plate && lamp);
  assert.equal(plate.turn, lamp.turn);
  assert.deepEqual(plate.words, ["1.4", "Laurier"]);
  assert.ok(plate.x > 0.04 && plate.x < 0.2 && Math.abs(plate.y - 4.8) < 1e-9, "in front of the arm, not inside it");
});
test("a dark pole has a dark arm, and its neighbour stays silver", () => {
  const bright = (shape: string) =>
    signalParts(named)
      .filter((p) => p.shape.startsWith(shape))
      .map((p) => p.tone[0] > 0.5);
  assert.deepEqual(
    [bright("signal_pole"), bright("signal_beam")],
    [
      [true, false],
      [true, false],
    ],
  );
});
test("a list from before the name plates is still drawn", () => {
  assert.equal(signalParts(corner).filter((p) => p.shape === "arm_plate").length, 0);
});
test("the slim set stands in the same places with the same phases, and hangs nothing over the road", () => {
  const given: Signals = {
      poles: [
        [10, 20, 0],
        [30, 40, 1],
      ],
      beams: [[0, 0, 5]],
      heads: [
        [0, 4, 0, 5.6, 0, 1, 0, 0],
        [0, 0.3, 0, 4.4, 0, 1, 0, 0],
        [1, 0, 0, 2.8, 1.5, 1, 1, 1],
      ],
    },
    slim = FRONTS.nordic.signals(given),
    wide = FRONTS.ottawa.signals(given),
    of = (parts: typeof slim, shape: string) => parts.filter((p) => p.shape === shape);
  assert.deepEqual(
    of(slim, "nordic_pole").map((p) => [p.x, p.y]),
    [
      [10, 20],
      [30, 40],
    ],
  );
  assert.equal(of(slim, "nordic_head").length, 1);
  assert.deepEqual(
    [of(slim, "nordic_head")[0].tone, of(slim, "nordic_walk")[0].tone],
    [of(wide, "signal_head")[0].tone, of(wide, "signal_walk")[0].tone],
  );
  assert.ok(
    slim.every(
      (p) =>
        Math.hypot(p.x - (p.foot?.[0] ?? p.x), p.y - (p.foot?.[1] ?? p.y)) < 0.2 && !p.shape.startsWith("signal_beam"),
    ),
  );
});
