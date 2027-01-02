import assert from "node:assert/strict";
import { test } from "node:test";
import { faintest, onSphere, rowsOf, starTurn } from "./star-rotation.ts";
import sky from "./stars.json" with { type: "json" };
import { skyAt } from "./sun-light.ts";

const seen = (when: Date, right: number, high: number): number[] => {
  const star = onSphere(right, high);
  return rowsOf(starTurn(when)).map((row) => row.reduce((sum, v, k) => sum + v * star[k], 0));
};
const near = (a: readonly number[], b: readonly number[]): number => Math.hypot(...a.map((v, k) => v - b[k]));
test("the stars turn with the real sky: the sun stands at its own place among them", () => {
  for (const hour of [15, 18, 21])
    assert.ok(
      near(seen(new Date(Date.UTC(2026, 2, 20, hour)), 0, 0), skyAt(new Date(Date.UTC(2026, 2, 20, hour))).disc) < 0.01,
    );
  const june = new Date("2026-06-21T17:00:00Z");
  assert.ok(near(seen(june, 90, 23.44), skyAt(june).disc) < 0.01);
});
test("the Pole Star stands in the north at the height of Ottawa all night", () => {
  for (let hour = 0; hour < 24; hour += 3) {
    const [x, y, z] = seen(new Date(Date.UTC(2026, 5, 5, hour)), 37.95, 89.26);
    assert.ok(z < -0.6 && Math.abs(x) < 0.02 && Math.abs(y - Math.sin((45.4 * Math.PI) / 180)) < 0.02);
  }
});
test("the city hides faint stars: few in the centre, more outside, most in 1893, hardly any under neon", () => {
  const calm = { far: 0, old: 0, neon: 0, moon: 0 },
    many = (more: Partial<typeof calm>) => {
      const limit = faintest(sky.faintest, { ...calm, ...more });
      return sky.rows.filter(([, , size]) => size < limit).length;
    },
    centre = many({});
  assert.ok(centre > 200 && centre < 700, `${centre}`);
  assert.ok(many({ far: 6000 }) > centre * 3 && many({ old: 1 }) > centre * 5);
  assert.ok(many({ neon: 1 }) < 30 && many({ moon: 1 }) < centre);
});
