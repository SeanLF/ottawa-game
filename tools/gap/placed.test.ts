import assert from "node:assert/strict";
import { test } from "node:test";
import { placed } from "./placed.ts";

const near = (a: number[], b: number[]) => a.forEach((v, k) => assert.ok(Math.abs(v - b[k]) < 1e-9, `${a} != ${b}`));

test("a quarter turn takes x to z and keeps the height", () => near(placed([2, 5, 0], 90), [0, 5, 2]));

test("the west wall of the drawing lands on the model's gravel frame", () =>
  near(placed(placed([-39.95, 12.42, 16.56], 329), 31), [-39.95, 12.42, 16.56]));
