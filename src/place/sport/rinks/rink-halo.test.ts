import assert from "node:assert/strict";
import { test } from "node:test";
import type { Rgb } from "./light-tints.ts";
import { tintAt } from "./rink-halo.ts";

const blue: Rgb = [0, 0, 1],
  pink: Rgb = [1, 0, 0.5];
test("the light on the snow has the colour of the board beside it, and moves with it", () => {
  assert.deepEqual(tintAt(blue, pink, 0, 0), blue);
  assert.deepEqual(tintAt(blue, pink, 0.5, 0), pink);
  assert.deepEqual(tintAt(blue, pink, 0.5, 20), blue);
});
