import assert from "node:assert/strict";
import { test } from "node:test";
import { sways } from "./eyes.ts";
import { type Acts, gait, pace } from "./gait.ts";

const acts: Acts = { walk: [0, 26, 24, 1.402], run: [26, 23, 30, 3.075], stand: [49, 142, 8, 0], look: [191, 72, 8, 0], swift: [284, 24, 33.333, 5.283], sprint: [308, 24, 30, 6.232] };
test("his eyes hold still while he stands, and move by centimetres while he goes", () => {
  const g = gait();
  assert.deepEqual(sways(g), { up: 0, left: 0 });
  let most = 0;
  for (let k = 0; k < 240; k += 1) { pace(g, acts, 12, false, 1 / 120); most = Math.max(most, Math.abs(sways(g).up)); }
  assert.ok(most > 0.015 && most < 0.03, String(most));
});
test("his eyes never jump: starting, speeding up, slowing down and stopping", () => {
  const g = gait();
  let was = sways(g);
  for (let t = 0; t < 8; t += 1 / 120) {
    pace(g, acts, t < 1 ? 0 : t < 4 ? Math.min(12, (t - 1) * 7) : t < 6 ? Math.max(1.2, 12 - (t - 4) * 9) : 0, false, 1 / 120);
    const now = sways(g);
    assert.ok(Math.hypot(now.up - was.up, now.left - was.left) < 0.008, `${t}`);
    was = now;
  }
  assert.ok(Math.hypot(was.up, was.left) < 1e-9);
});
