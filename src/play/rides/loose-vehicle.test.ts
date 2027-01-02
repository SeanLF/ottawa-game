import assert from "node:assert/strict";
import { test } from "node:test";
import { away, loose } from "./loose-vehicle.ts";

const run = (fps: number, seconds = 3.3) => {
  const b = loose(0, 0, 16.5, 0),
    home = { x: 15, y: 2 },
    path: [t: number, x: number, high: number, pitch: number][] = [];
  for (let k = 1; k <= seconds * fps; k += 1) {
    away(b, k / fps, home, 1 / fps);
    path.push([k / fps, b.x, b.high, b.pitch]);
  }
  return { b, path };
};
test("the board digs in its nose, stays behind its rider and comes back to his feet before he is up", () => {
  for (const fps of [30, 60, 120]) {
    const { b, path } = run(fps);
    assert.ok(Math.hypot(b.x - 15, b.y - 2) < 0.02, `${fps}: ends at ${b.x.toFixed(2)}`);
    assert.ok(path.filter(([t]) => t < 1.7).every(([, x]) => x < 12));
    assert.ok(path.every(([, , high]) => high >= 0 && high < 0.9));
    assert.ok(Math.abs(Math.sin(b.pitch / 2)) < 1e-6, "and stands on its wheel");
  }
});
