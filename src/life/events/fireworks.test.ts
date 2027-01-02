import assert from "node:assert/strict";
import { test } from "node:test";
import { SLOTS } from "./firework-limits.ts";
import rows from "./firework-shows.json" with { type: "json" };
import table from "./fireworks.json" with { type: "json" };
import { burns, inAir, LASTS, score, shines, WATER } from "./fireworks.ts";
import { secondOf } from "./show-timing.ts";

const MEMORIAL = [95.5, 375.5],
  LAND = { stage: [-1671, -533], island: [-1314, -7] };
test("the fireworks last six minutes and end with the most", () => {
  assert.equal(LASTS, 360);
  assert.equal(rows.fireworks.lasts, LASTS);
  assert.ok(score.every((s) => s.leaves >= 0 && s.opens > s.leaves && s.opens + burns(s) <= LASTS));
  const many = (from: number, to: number): number => score.filter((s) => s.opens >= from && s.opens < to).length;
  assert.ok(many(330, 360) > many(0, 30) && many(330, 360) > many(140, 170));
});
test("there are never more shells in the air than are drawn", () => {
  let most = 0;
  for (let t = 0; t < LASTS; t += 0.1) most = Math.max(most, inAir(t).length);
  assert.ok(most <= SLOTS, `${most} at once`);
  assert.ok(most > SLOTS / 2, `${most} at once, so fewer places would do`);
});
test("they open over the river, high above it and far from the War Memorial", () => {
  for (const s of score) {
    assert.ok(Math.hypot(s.x - MEMORIAL[0], s.y - MEMORIAL[1]) > 700);
    assert.ok(s.high - WATER > table.kinds[s.kind].opens * s.size * 0.8, `${s.kind} opens down to the water`);
    for (const [x, y] of Object.values(LAND)) assert.ok(Math.hypot(s.x - x, s.y - y) > 130);
  }
});
test("a shell is brightest when it opens, and dark before and after", () => {
  const [s] = score;
  assert.equal(shines(s, s.opens - 0.1), 0);
  assert.ok(shines(s, s.opens) > shines(s, s.opens + 0.5) && shines(s, s.opens + burns(s)) < 0.01);
});
test("they begin at 22:00 on the first of July and on no other day", () => {
  const at = { month: 7, day: 1, hour: 22, now: true };
  assert.equal(secondOf(rows.fireworks, at, 0, 30), 30);
  assert.equal(secondOf(rows.fireworks, { ...at, month: 6 }, 0, 30), null);
});
