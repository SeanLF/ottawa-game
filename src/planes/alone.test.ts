import assert from "node:assert/strict";
import { test } from "node:test";
import { alone, down, hallowed, onward, open } from "./alone.ts";

test("from anywhere over the city an empty plane comes down in an open place, out of sight and never near the Hill", () => {
  const starts = [
    [-5000, -4000],
    [0, 0],
    [300, 600],
    [95, 1500],
    [-200, 1300],
    [2000, 2500],
    [2060, -10924],
    [-9000, 6000],
    [9000, -3000],
    [900, 390],
    [-1500, 200],
  ];
  for (const [x, y] of starts)
    for (const z of [110, 400, 1500])
      for (const v of [30, 90, 300])
        for (let k = 0; k < 8; k += 1) {
          const from = { x, y, z, v, face: (k * Math.PI) / 4, pitch: 0, bank: 0 },
            says = `${x} ${y} ${z} ${v} ${k}`;
          /** Aimed at the Hill from just outside, no wing turns on the spot. */
          const near = hallowed(from, 1500) ? 550 : 900;
          let a = alone(from),
            t = 0,
            left = !hallowed(from, near),
            low = Infinity;
          for (; !down(a) && t < 500; t += 1 / 30) {
            a = onward(a, 1 / 30);
            if (!hallowed(a, near)) left = true;
            else assert.ok(!left || (v > 100 && a.z - a.goal[2] > 90), `back over the Hill from ${says}, ${a.z}`);
            if (Math.hypot(a.x - a.goal[0], a.y - a.goal[1]) > 900 && t > 12) low = Math.min(low, a.z - a.goal[2]);
          }
          assert.ok(down(a), `never down from ${says}`);
          assert.ok(
            Math.hypot(a.x - a.goal[0], a.y - a.goal[1]) < 100,
            `beside the field from ${says}: ${Math.hypot(a.x - a.goal[0], a.y - a.goal[1])}`,
          );
          assert.ok(Math.hypot(a.x - x, a.y - y) > 2000, `in sight from ${says}`);
          assert.ok(low > 130, `low over the houses from ${says}: ${low}`);
        }
});
test("no open place is near the Hill or the War Memorial", () => {
  for (const [x, y] of open) assert.ok(!hallowed({ x, y }, 2300));
});
