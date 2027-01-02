import assert from "node:assert/strict";
import { test } from "node:test";
import { writeBodyRows } from "./body-rows.ts";

test("body rows write state, pose and sliding speed at the slot offset", () => {
  const out = new Float32Array(20),
    body = {
      translation: () => ({ x: 1, y: 2, z: 3 }),
      rotation: () => ({ x: 0, y: 0.5, z: 0, w: 0.5 }),
      linvel: () => ({ x: 4, y: 5, z: 6 }),
    } as never;
  writeBodyRows([[1, { body, lies: true }]], out, 0, 10);
  assert.deepEqual([...out.slice(10, 20)], [2, 1, 2, 3, 0, 0.5, 0, 0.5, 4, 6]);
});
