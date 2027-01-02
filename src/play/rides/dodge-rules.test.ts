import assert from "node:assert/strict";
import { test } from "node:test";
import { rows } from "../player/move.ts";
import { aside } from "./dodge-rules.ts";

const rider = { x: 0, y: 0, vx: 0, vy: 10 };
test("whoever is in the way of a fast rider steps off to the side they already stand on", () => {
  const right = aside(0.4, 12, rider),
    left = aside(-0.4, 12, rider);
  assert.ok(right && left);
  assert.ok(right[0] > 1 && Math.abs(right[1]) < 1e-9 && left[0] < -1);
});
test("people behind, far off, beside the way or near a slow rider carry on", () => {
  for (const [x, y] of [
    [0, -3],
    [0, 30],
    [2.5, 8],
  ])
    assert.equal(aside(x, y, rider), null);
  assert.equal(aside(0, 5, { ...rider, vy: 3 }), null);
});
test("a walker who starts in the middle of the way is out of it before the rider comes", () => {
  let x = 0.05,
    t = 0;
  for (; 12 - 10 * t > 0; t += 1 / 60) {
    const go = aside(x, 12, { ...rider, y: 10 * t });
    if (go && t > 0.45) x += (Math.sign(go[0]) * 1.2 * 1.7) / 60;
  }
  assert.ok(x > 1, `${x.toFixed(2)} m aside`);
});
test("a horse at a walk has people out of its way too, which a bike at that pace has not", () => {
  const slow = { x: 0, y: 0, vx: 0, vy: 1.7 },
    horse = { ...slow, berth: rows.horse.berth };
  assert.equal(aside(0.5, 5, slow), null);
  let x = 0.05,
    t = 0;
  for (; 6 - 1.7 * t > 0.8; t += 1 / 60) {
    const go = aside(x, 6, { ...horse, y: 1.7 * t });
    if (go && t > 0.45) x += (Math.sign(go[0]) * 1.2 * 1.7) / 60;
  }
  assert.ok(x > 1.8, `${x.toFixed(2)} m aside`);
});
