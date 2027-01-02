import assert from "node:assert/strict";
import { test } from "node:test";
import { bloomed, dragged, nearest, pulled, spread, strayed } from "./gun-spread.ts";

const still = { aim: 0, speed: 0, bloom: 0 },
  target = { x: 10, y: 0, z: 0, face: 0, size: 1 };
test("the sights are exact, the hip is not, and walking and firing make it worse", () => {
  assert.ok(spread({ ...still, aim: 1 }) < spread(still) / 5);
  assert.ok(spread({ ...still, speed: 3 }) > spread(still) && spread({ ...still, bloom: 1 }) > spread(still));
  assert.ok(
    Math.tan(spread({ aim: 0, speed: 9, bloom: 1 })) * 4 < 0.3,
    "at 4 m even the worst shot still meets a body",
  );
});
test("the pace of a ride shakes his hand, less through the sights", () => {
  const calm = { ...still, shakes: 0 },
    fast = { ...still, shakes: 0.03 };
  assert.ok(spread(fast) > spread(calm) + 0.029);
  assert.ok(spread({ ...fast, aim: 1 }) - spread({ ...calm, aim: 1 }) < 0.016);
});
test("firing fast opens the spread to its limit, waiting closes it", () => {
  let bloom = 0;
  for (let k = 0; k < 6; k += 1) bloom = bloomed(bloom, 0.16, 1);
  assert.ok(bloom > 0.5 && bloom <= 1);
  assert.ok(bloomed(bloom, 1, 0) < 0.01);
});
test("a stray shot stays inside the spread and stays a unit vector", () => {
  for (let k = 0; k < 200; k += 1)
    for (const way of [
      [1, 0, 0],
      [0, 0.6, -0.8],
    ] as const) {
      const [x, y, z] = strayed(way, 0.05, Math.random);
      assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-9);
      assert.ok(Math.acos(Math.min(1, x * way[0] + y * way[1] + z * way[2])) < 0.0501);
    }
  assert.deepEqual(
    strayed([1, 0, 0], 0, () => 0.3).map((v) => +v.toFixed(9)),
    [1, 0, 0],
  );
});
test("the controller gets help only near a target, and only while he moves a stick", () => {
  const on = nearest([0, 0, 1.1], 0, 0, [target], 0.12, 60),
    beside = nearest([0, 0, 1.1], 0.1, 0, [target], 0.12, 60);
  assert.equal(on?.near, 1);
  assert.ok(beside && beside.near < 1 && beside.left < 0);
  assert.equal(nearest([0, 0, 1.1], 0.5, 0, [target], 0.12, 60), null);
  assert.equal(nearest([0, 0, 1.1], 0, 0, [target], 0.12, 8), null);
  assert.ok(dragged(1) < 0.5 && dragged(0) === 1);
  assert.equal(pulled({ left: 0.05, near: 1 }, 0, 0.016), 0);
  assert.ok(pulled({ left: 0.05, near: 1 }, 1, 0.016) > 0 && pulled({ left: 0.05, near: 1 }, 1, 0.016) < 0.05);
});
