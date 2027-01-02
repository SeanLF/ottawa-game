import assert from "node:assert/strict";
import { test } from "node:test";
import { wrap } from "../../base/core/angle-wrap.ts";
import { clock, follow, heights, lasting, ride, seat, standing } from "./fast-travel-path.ts";
import { smoothed } from "./route.ts";

const turn = (a: number, b: number) => Math.abs(wrap(a - b));
const made = (way: number[]) => {
  const at = smoothed(way);
  return ride(
    at,
    at.map(() => 60),
  );
};
const straight = made([0, 0, 1500, 0]),
  corners = made([0, 0, 300, 0, 300, 400, 700, 400, 700, 900, 900, 900]);
test("it takes 2.5 to 4 seconds over any far distance", () => {
  for (const d of [200, 500, 1500, 5000, 12000]) assert.ok(lasting(d) >= 2.5 && lasting(d) <= 4, `${d}: ${lasting(d)}`);
});
for (const [name, r] of [
  ["straight", straight],
  ["corners", corners],
] as const)
  for (const fps of [30, 60, 120])
    test(`${name}: gentle at both ends, never backwards, at ${fps} frames a second`, () => {
      const n = Math.round(r.lasts * fps);
      let was = seat(r, 0),
        top = 0,
        swing = 0;
      assert.ok(was.speed < 2);
      for (let k = 1; k <= n; k += 1) {
        const now = seat(r, k / n);
        assert.ok(now.s >= was.s - 1e-9);
        if (k / fps < 0.25 || (n - k) / fps < 0.25)
          assert.ok(now.speed < 60, `${now.speed.toFixed(0)} m/s near an end`);
        swing = Math.max(swing, turn(now.face, was.face) * fps);
        top = Math.max(top, now.speed);
        was = now;
      }
      assert.ok(top > 400, `${top}`);
      assert.ok(swing < 7, `the view swings ${swing.toFixed(1)} rad/s`);
      assert.ok(Math.hypot(was.x - r.at[r.at.length - 1].x, was.y - r.at[r.at.length - 1].y) < 0.01);
    });
test("the view turns before the corner, not after it", () => {
  const r = made([0, 0, 500, 0, 500, 500]);
  let before = 0;
  for (let t = 0; t < 1; t += 0.002) {
    const p = seat(r, t);
    if (p.x < 485 && p.y < 1) before = Math.max(before, p.face);
  }
  assert.ok(before > 0.4, `${before.toFixed(2)}`);
});
test("a river is crossed on the bridge and a path below a bridge stays below", () => {
  const over = heights(
    [...Array(40)].map((_, k) => (k > 10 && k < 30 ? { ground: 42, deck: 59 } : { ground: 58, deck: null })),
  );
  assert.ok(Math.min(...over) >= 58);
  const under = heights([...Array(40)].map((_, k) => ({ ground: 42, deck: k > 18 && k < 24 ? 59 : null })));
  assert.equal(Math.max(...under), 42);
});
test("it waits for a place that is not there yet, but not for ever", () => {
  const run = (ready: (s: number) => boolean) => {
    let t = 0,
      pace = 1,
      s = 0;
    while (t < 1 && s < 60) {
      [t, pace] = clock(t, pace, ready(s), 3.5, 1 / 60);
      s += 1 / 60;
    }
    return s;
  };
  assert.ok(Math.abs(run(() => true) - 3.5) < 0.1);
  const late = run((s) => s > 5);
  assert.ok(late > 5 && late < 8, `${late}`);
  assert.ok(run(() => false) < 14);
});
test("the view goes the short way round and takes its time", () => {
  assert.ok(Math.abs(follow(3, -3, 0.01) - 3.065) < 1e-9);
  assert.ok(Math.abs(follow(0.2, 0.21, 0.1) - 0.21) < 1e-9);
});
test("stopping short is decided on the way and never takes us back", () => {
  const n = 240,
    from = seat(straight, 0.7).s;
  let s = from;
  for (let k = 0.7 * n; k <= n; k += 1) {
    const p = seat(straight, k / n, { from, end: straight.long - 60 });
    assert.ok(p.s >= s - 1e-6 && p.s - s < 40);
    s = p.s;
  }
  assert.ok(Math.abs(straight.long - 60 - s) < 1e-6, `${s}`);
});

test("a route stands on ice or the water surface, never the bed", () => {
  assert.equal(standing(-3, 58), 58);
  assert.equal(standing(null, 58), 58);
  assert.equal(standing(12, null), 12);
  assert.equal(standing(-3, null), -3);
});
