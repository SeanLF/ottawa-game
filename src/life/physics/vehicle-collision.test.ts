import assert from "node:assert/strict";
import { test } from "node:test";
import { type Clashing, clash } from "./vehicle-collision.ts";

const car = (more: Partial<Clashing> = {}): Clashing => ({
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  spin: 0,
  kilos: 1600,
  long: 4.8,
  wide: 1.85,
  ...more,
});
const near = (a: number, b: number, by = 1e-6): boolean => Math.abs(a - b) < by;
test("what one loses the other gets, in speed and in turning", () => {
  const a = car({ vx: 14, kilos: 1600 }),
    b = car({ x: 4, y: 1.4, vy: -3, kilos: 4200, long: 7.2, wide: 2.4 }),
    at = { x: 2.4, y: 0.6 },
    r = clash(a, b, at, { x: -1, y: 0 }),
    i = (c: Clashing): number => (c.kilos * (c.long ** 2 + c.wide ** 2)) / 12;
  assert.ok(near(a.kilos * r.a.vx + b.kilos * r.b.vx, 0) && near(a.kilos * r.a.vy + b.kilos * r.b.vy, 0));
  const about = (c: Clashing, d: typeof r.a): number => c.kilos * (c.x * d.vy - c.y * d.vx) + i(c) * d.spin;
  assert.ok(near(about(a, r.a) + about(b, r.b), 0, 1e-3));
});
test("a car that is hit in the middle goes straight on, and one that is hit at its tail turns", () => {
  const he = car({ y: -4, vy: 12 }),
    n = { x: 0, y: -1 },
    middle = clash(he, car(), { x: 0, y: -0.9 }, n).b,
    tail = clash({ ...he, x: -1.9 }, car(), { x: -1.9, y: -0.9 }, n).b;
  assert.ok(near(middle.spin, 0) && middle.vy > 5);
  assert.ok(tail.spin < -1 && tail.vy > 1 && tail.vy < middle.vy);
});
test("a truck pushes a car away and hardly feels it, and a car stops at a truck", () => {
  const n = { x: -1, y: 0 },
    at = { x: 3, y: 0 },
    hits = clash(car({ vx: 12, kilos: 12000, long: 12, wide: 2.5 }), car({ x: 6 }), at, n),
    stops = clash(car({ vx: 12 }), car({ x: 6, kilos: 12000, long: 12, wide: 2.5 }), at, n);
  assert.ok(hits.a.vx > -2.5 && hits.b.vx > 10 && hits.b.vx < 15);
  assert.ok(12 + stops.a.vx < 2 && stops.b.vx < 2.5);
});
test("two that go apart already do nothing to each other, and no crash adds energy", () => {
  assert.equal(clash(car({ vx: -3 }), car({ x: 5 }), { x: 2.4, y: 0 }, { x: -1, y: 0 }).into, 0);
  const energy = (c: Clashing, d = { vx: 0, vy: 0, spin: 0 }): number =>
    (c.kilos *
      ((c.vx + d.vx) ** 2 + (c.vy + d.vy) ** 2 + ((c.long ** 2 + c.wide ** 2) / 12) * (c.spin + d.spin) ** 2)) /
    2;
  for (let k = 0; k < 60; k += 1) {
    const w = k * 0.7,
      a = car({ vx: 9 + (k % 7), vy: (k % 5) - 2 }),
      b = car({ x: 3, y: (k % 9) / 4 - 1, vx: -(k % 4), spin: (k % 3) - 1, kilos: 900 + k * 90 }),
      r = clash(a, b, { x: 2.2, y: (k % 9) / 5 - 0.8 }, { x: -Math.cos(w * 0.05), y: -Math.sin(w * 0.05) });
    assert.ok(energy(a, r.a) + energy(b, r.b) <= energy(a) + energy(b) + 1e-6, `${k}`);
  }
});
