import assert from "node:assert/strict";
import { test } from "node:test";
import { measured, sides } from "./side-measurement.ts";

test("a deck walk is measured along the edge it lies by, however the bridge turns", () => {
  const cos = Math.cos(0.9),
    sin = Math.sin(0.9),
    at = (s: number, d: number): [number, number] => [s * cos - d * sin, s * sin + d * cos],
    list = sides([[at(0, 0), at(40, 0), at(40, 20), at(0, 20), at(0, 0)]]),
    got = measured(list, [
      [...at(10, 0), 0],
      [...at(13, 0), 0],
      [...at(10, 2.5), 2.5],
    ]);
  assert.ok(Math.abs(got[1] - got[0] - 3) < 1e-6);
  assert.ok(Math.abs(got[2] - got[0]) < 1e-6);
});
