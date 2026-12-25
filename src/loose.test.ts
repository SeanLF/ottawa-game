import assert from "node:assert/strict";
import { test } from "node:test";
import { sorted } from "./loose.ts";

const loose = sorted([[0, 0, 10, 0, 40, 10]]);
test("the painted end that runs into the road is left out", () => { assert.ok(loose([2, 0.1, 4.5, 0.1])); assert.ok(loose([31, 7, 33.4, 7.8])); });
test("a lane beside it and a path across it stay", () => { assert.ok(!loose([2, 1.6, 4.5, 1.6])); assert.ok(!loose([5, -1.2, 5, 1.2])); });
test("the lane before the cut stays", () => assert.ok(!loose([-2.6, 0, -0.4, 0])));
