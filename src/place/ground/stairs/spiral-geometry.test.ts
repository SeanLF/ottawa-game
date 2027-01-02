import assert from "node:assert/strict";
import { test } from "node:test";
import { bodyAt, clearOf } from "../../../base/core/body-collision.ts";
import { pointAt, railings, type Spiral, stepOn, tightAt } from "./spiral-geometry.ts";

const s: Spiral = {
    id: 1,
    x: 0,
    y: 0,
    inner: 1,
    outer: 2.2,
    low: 0,
    high: 8,
    n: 80,
    from: 0,
    turn: 5 * Math.PI,
    flat: 1.1,
    door: [-2.31 * Math.cos(0.5), -2.31 * Math.sin(0.5), Math.sin(0.5), -Math.cos(0.5), 0.95],
  },
  mid = 1.6;
test("whoever walks round it climbs from the ground to the bridge in even steps, and down again", () => {
  let z = 0;
  const way = Array.from({ length: 900 }, (_, k) => (k / 899) * (s.turn + 0.5));
  for (const a of way) {
    const h = stepOn(s, ...pointAt(s, mid, a), z);
    assert.ok(h !== null && h >= z - 1e-9 && h - z < 0.11, `${a.toFixed(2)}: ${z} to ${h}`);
    z = h;
  }
  assert.equal(z, 8);
  for (const a of way.reverse()) {
    const h = stepOn(s, ...pointAt(s, mid, a), z);
    assert.ok(h !== null && h <= z + 1e-9 && z - h < 0.11);
    z = h;
  }
  assert.ok(z < 0.11);
});
test("the turns lie over each other and each carries only whoever is on it", () => {
  const [x, y] = pointAt(s, mid, 1),
    on = [0.6, 3.8, 7].map((z) => stepOn(s, x, y, z) as number);
  assert.ok(on[1] - on[0] > 3 && on[2] - on[1] > 3, on.join());
  assert.equal(stepOn(s, ...pointAt(s, mid, 3), 0), null);
});
test("beside it and in its middle there is no floor", () => {
  assert.equal(stepOn(s, 4, 0, 9), null);
  assert.equal(stepOn(s, 0, 0, 9), null);
});
test("the last piece leads through the door onto the bridge, and no railing stands in the door", () => {
  const [dx, dy, ux, uy] = s.door;
  assert.equal(stepOn(s, dx, dy, 8), 8);
  const e = railings(s),
    n = [s.x - dx, s.y - dy],
    l = Math.hypot(...n);
  for (let k = 0; k < e.length; k += 8)
    if (e[k + 6] > 7.9) {
      const x = (e[k] + e[k + 2]) / 2 - dx,
        y = (e[k + 1] + e[k + 3]) / 2 - dy;
      assert.ok(Math.abs(x * ux + y * uy) > 0.9 || (x * n[0] + y * n[1]) / l > 1, `${x},${y}`);
    }
});
test("a head has room under every turn", () => {
  assert.ok((s.high - s.low) / (s.turn / (2 * Math.PI)) - 0.3 > 2.2);
});
const EYES = 1.7,
  walls = [{ edges: Float32Array.from(railings(s)) }];
const goes = (
  from: [number, number, number],
  to: (at: [number, number, number], k: number) => [number, number],
  n: number,
): [number, number, number] => {
  let [x, y, z] = from;
  for (let k = 0; k < n; k += 1) {
    const [gx, gy] = to([x, y, z], k),
      l = Math.hypot(gx - x, gy - y) || 1,
      step = Math.min(l, 0.03);
    [x, y] = clearOf(
      walls,
      x + ((gx - x) / l) * step,
      y + ((gy - y) / l) * step,
      bodyAt(z, 0, EYES),
      tightAt(s, x, y) ? 0.42 : 0.7,
    );
    z = stepOn(s, x, y, z) ?? (z > 7.4 && (x - s.door[0]) * s.x + (y - s.door[1]) * s.y >= 0 ? 8 : 0);
  }
  return [x, y, z];
};
test("he comes from the path, winds his way up between the railings and steps out onto the bridge", () => {
  const [dx, dy] = s.door,
    l = Math.hypot(dx, dy),
    out: [number, number] = [dx + (dx / l) * 2, dy + (dy / l) * 2],
    start: [number, number, number] = [...pointAt(s, 3.6, -0.5), 0];
  let a = -0.4,
    most = 0;
  const end = goes(
    start,
    ([x, y, z]) => {
      most = Math.max(most, z);
      const [gx, gy] = pointAt(s, mid, a);
      if (Math.hypot(gx - x, gy - y) < 0.35 && a < s.turn + s.flat / 2) a += 0.12;
      return a < s.turn + s.flat / 2 ? pointAt(s, mid, a) : out;
    },
    4000,
  );
  assert.equal(most, 8);
  assert.ok(Math.hypot(end[0] - out[0], end[1] - out[1]) < 0.1, end.join());
});
test("wherever he stands on it, no railing lets him through", () => {
  for (let a = 0.6; a < s.turn - 0.3; a += 0.37)
    for (const r of [0, 5]) {
      const [x, y] = pointAt(s, mid, a),
        z = stepOn(s, x, y, ((s.high - s.low) * a) / s.turn) as number,
        goal = pointAt(s, r, a),
        [ex, ey, ez] = goes([x, y, z], () => goal, 200),
        far = Math.hypot(ex, ey);
      assert.ok(
        far > s.inner && far < s.outer && Math.abs(ez - z) < 0.8,
        `${a.toFixed(2)} towards ${r}: ${far.toFixed(2)}, ${z.toFixed(2)} to ${ez.toFixed(2)}`,
      );
    }
});
