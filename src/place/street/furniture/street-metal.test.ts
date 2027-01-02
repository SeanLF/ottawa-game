import assert from "node:assert/strict";
import test from "node:test";
import { streetMetal } from "./street-metal.ts";

const RANGES = {
  post_box: { high: [1.17, 1.23], wide: [0.45, 0.65], deep: [0.4, 0.6] },
  meter: { high: [1.37, 1.43], wide: [0.28, 0.42], deep: [0.2, 0.35] },
  charger: { high: [1.67, 1.73], wide: [0.3, 0.5], deep: [0.25, 0.45] },
  tap: { high: [1.0, 1.15], wide: [0.4, 0.6], deep: [0.65, 0.9] },
  phone_post: { high: [1.98, 2.16], wide: [0.7, 0.86], deep: [0.45, 0.62] },
  recycling: { high: [1.07, 1.18], wide: [1.2, 1.4], deep: [0.45, 0.62] },
} as const;
const areaOf = (g: ReturnType<(typeof streetMetal)[keyof typeof streetMetal]>) => {
  const at = g.getAttribute("position"),
    index = g.index;
  assert.ok(index);
  let least = Infinity;
  for (let k = 0; k < index.count; k += 3) {
    const [a, b, c] = [index.getX(k), index.getX(k + 1), index.getX(k + 2)],
      u = [at.getX(a), at.getY(a), at.getZ(a)],
      v = [at.getX(b) - u[0], at.getY(b) - u[1], at.getZ(b) - u[2]],
      w = [at.getX(c) - u[0], at.getY(c) - u[1], at.getZ(c) - u[2]],
      cross = [v[1] * w[2] - v[2] * w[1], v[2] * w[0] - v[0] * w[2], v[0] * w[1] - v[1] * w[0]];
    least = Math.min(least, Math.hypot(...cross) / 2);
  }
  return least;
};
test("the street metal makers keep their names", () => {
  assert.deepEqual(Object.keys(streetMetal).sort(), ["charger", "meter", "phone_post", "post_box", "recycling", "tap"]);
});
test("every street metal shape stands on the ground, fits its range and stays under the triangle limit", () => {
  for (const [name, make] of Object.entries(streetMetal))
    for (const fine of [true, false]) {
      const g = make(fine),
        range = RANGES[name as keyof typeof RANGES];
      g.computeBoundingBox();
      const box = g.boundingBox;
      assert.ok(box, name);
      assert.ok(Math.abs(box.min.y) < 0.01, `${name}: base ${box.min.y}`);
      assert.ok(box.max.y > range.high[0] && box.max.y < range.high[1], `${name}: high ${box.max.y}`);
      assert.ok(box.max.x - box.min.x > range.wide[0] && box.max.x - box.min.x < range.wide[1], `${name}: wide`);
      assert.ok(box.max.z - box.min.z > range.deep[0] && box.max.z - box.min.z < range.deep[1], `${name}: deep`);
      const triangles = (g.index?.count ?? 0) / 3;
      assert.ok(triangles > 0 && triangles < 2500, `${name}: ${triangles}`);
      assert.ok(areaOf(g) > 1e-8, `${name}: zero-area face`);
    }
});
test("every street metal shape keeps its colours real and muted", () => {
  for (const [name, make] of Object.entries(streetMetal)) {
    const dye = make(true).getAttribute("dye");
    let sat = 0,
      value = 0;
    for (let k = 0; k < dye.count; k += 1) {
      const [r, g, b] = [dye.getX(k), dye.getY(k), dye.getZ(k)],
        high = Math.max(r, g, b),
        low = Math.min(r, g, b);
      value = Math.max(value, high);
      sat = Math.max(sat, high ? (high - low) / high : 0);
    }
    assert.ok(sat <= 0.75, `${name}: saturation ${sat}`);
    assert.ok(value <= 0.9, `${name}: value ${value}`);
  }
});
