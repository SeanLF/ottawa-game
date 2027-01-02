import assert from "node:assert/strict";
import { test } from "node:test";
import { drops } from "../../ground/city-blocks/slope.ts";
import rules from "./thickets.json" with { type: "json" };
import { thicket } from "./thickets.ts";

const N = 65,
  field = (at: (x: number, y: number) => number) => {
    const ground = Float32Array.from({ length: N * N }, (_, k) => at((k % N) * 2, Math.floor(k / N) * 2));
    return { n: N, ground, tall: drops(ground, N) };
  },
  free = () => 9;
const slope = (degrees: number) => field((x) => x * Math.tan((degrees * Math.PI) / 180));

test("shrubs grow on a steep grass bank, not on a lawn and not on a cliff", () => {
  assert.ok(thicket(slope(35), 0, 0, free).length > 20);
  assert.equal(thicket(slope(15), 0, 0, free).length, 0);
  assert.equal(thicket(slope(60), 0, 0, free).length, 0);
});
test("a hill full of banks never gets more shrubs than its share, because each one costs time", () => {
  for (const at of [0, 1280, -3840]) assert.ok(thicket(slope(35), at, at, free).length <= rules.most);
});
test("no shrub stands where a path leaves it no room", () => {
  for (const s of thicket(slope(35), 0, 0, (u) => (u > 60 ? 0 : 9))) assert.ok(s.x <= 60);
});
test("the same bank gets the same shrubs each time, and they sit on the ground", () => {
  const land = slope(35),
    one = thicket(land, 256, 512, free);
  assert.deepEqual(one, thicket(land, 256, 512, free));
  for (const s of one) {
    const high = (s.x - 256) * Math.tan((35 * Math.PI) / 180);
    assert.ok(s.z <= high + 0.01 && s.z > high - 1.5, `${s.z} against ${high}`);
  }
});
