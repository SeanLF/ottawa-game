import assert from "node:assert/strict";
import { test } from "node:test";
import { farFrom, worth } from "./reach.ts";

const REACH = 760, FORGET = 1150, CELL = 128;
test("a block is never fetched only to be dropped again, standing, running or on a long jump", () => {
  let kept = 0;
  for (const look of [0, 0.7, 2.4, 4]) for (const speed of [0, 60]) for (const goal of [null, { x: 2600, y: -900 }]) {
    const me = { x: 528, y: 176, vx: speed * Math.cos(look), vy: speed * Math.sin(look), look };
    for (let i = -20; i < 32; i += 1) for (let j = -20; j < 20; j += 1) {
      const x = (i + 0.5) * CELL, y = (j + 0.5) * CELL;
      if (worth(x, y, me, goal, REACH, FORGET) === Infinity) continue;
      kept += 1;
      assert.ok(farFrom(x, y, me, goal) < FORGET, `${x},${y} would be fetched and dropped`);
    }
  }
  assert.ok(kept > 500);
});
