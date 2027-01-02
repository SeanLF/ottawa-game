import assert from "node:assert/strict";
import { test } from "node:test";
import { offPosts } from "../../base/core/body-collision.ts";
import { footing, spin } from "./model-placement.ts";

const bench = { west: -0.9, east: 0.9, back: -0.3, front: 0.3 },
  at = (angle: number) => footing(bench, { x: 100, y: 50, angle, size: 1, tall: 1 });
const moved = (posts: ReturnType<typeof at>, x: number, y: number) => {
  const [a, b] = offPosts(posts, x, y);
  return Math.hypot(a - x, b - y) > 0.01;
};
test("a bench is solid along its whole length and nowhere else, whichever way it is turned", () => {
  for (const angle of [0, 0.7, Math.PI / 2, 3])
    for (const u of [-1.6, -0.8, 0, 0.8, 1.6])
      for (const v of [-0.9, 0, 0.9]) {
        const x = 100 + u * Math.cos(angle) - v * Math.sin(angle),
          y = 50 + u * Math.sin(angle) + v * Math.cos(angle);
        assert.equal(moved(at(angle), x, y), Math.abs(u) < 1 && v === 0, `${angle} ${u} ${v}`);
      }
});
test("the front of a bench and the nose of a car both point the way they are turned", () => {
  const ahead = (model: string, x: number, z: number) => {
    const a = spin(model, 0.5);
    return Math.atan2(x * Math.sin(a) - z * Math.cos(a), x * Math.cos(a) + z * Math.sin(a));
  };
  assert.ok(Math.abs(ahead("kit/bench", 0, 1) - 0.5) < 1e-9);
  assert.ok(Math.abs(ahead("rides/bus", 1, 0) - 0.5) < 1e-9);
});
test("a whole building put down as a thing does not become thousands of posts", () => {
  assert.ok(
    footing({ west: -40, east: 40, back: -30, front: 30 }, { x: 0, y: 0, angle: 0, size: 1, tall: 1 }).length < 200,
  );
});
