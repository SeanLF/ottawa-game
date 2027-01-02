import assert from "node:assert/strict";
import { test } from "node:test";
import { clear, cover, fresh, type Mind, next, type Ways } from "./bot-ai.ts";
import { aimed, flies, thrown } from "./shot-flight.ts";

const ways: Ways = { out: 5, safe: 2, hides: [0.8, 2], aims: [1, 2.2], peeks: 3, runs: 9 },
  calm = { sees: true, there: false, stuck: false, hit: false, roll: 0.5 };
test("a ball held as told comes down on the spot, near and far, uphill and down", () => {
  for (const to of [
    [8, 3, 1.2],
    [30, -12, 1.4],
    [40, 0, 9],
    [25, 5, -4],
  ] as const) {
    const way = aimed([0, 0, 1.4], to, 60);
    assert.ok(way);
    let s = thrown([0, 0, 1.4], way, 60, 0, 0),
      best = Infinity;
    for (let k = 0; k < 2000; k += 1) {
      s = flies(s, 0.0005);
      best = Math.min(best, Math.hypot(s.at[0] - to[0], s.at[1] - to[1], s.at[2] - to[2]));
    }
    assert.ok(best < 0.05, `${to}: ${best}`);
  }
  assert.equal(aimed([0, 0, 1], [900, 0, 1], 60), null);
});
test("whoever is hit goes off the field, comes back, and cannot be hit at once again", () => {
  let m = next({ ...fresh(0), does: "aims", until: 9 }, { ...calm, t: 3, hit: true }, ways);
  assert.equal(m.does, "out");
  assert.equal(next(m, { ...calm, t: 5, hit: true }, ways), m);
  m = next(m, { ...calm, t: 8.1 }, ways);
  assert.equal(m.does, "runs");
  assert.equal(next(m, { ...calm, t: 9, hit: true }, ways).does, "runs");
  assert.equal(next(m, { ...calm, t: 10.2, hit: true }, ways).does, "out");
});
test("a player goes round: run, hide, look out, and after a few looks on to the next cover", () => {
  let m: Mind = { ...fresh(0), goal: { x: 1, y: 1 }, until: 9 };
  const seen: string[] = [];
  for (let t = 0; t < 40; t += 0.05) {
    const was = m;
    m = next(m, { ...calm, t, there: m.does === "runs" && t - m.since > 2 }, ways);
    if (m.does === "runs" && !m.goal) m = { ...m, goal: { x: 1, y: 1 } };
    if (m.does !== was.does) seen.push(m.does);
  }
  assert.deepEqual(seen.slice(0, 7), ["hides", "aims", "hides", "aims", "hides", "aims", "runs"]);
});
test("nobody stands still for ever: without a sight of the others a player moves on", () => {
  let m: Mind = { ...fresh(0), does: "aims", until: 99, goal: { x: 0, y: 0 } };
  for (let t = 0; t < 2; t += 0.1) m = next(m, { ...calm, t, sees: false }, ways);
  assert.equal(m.does, "runs");
});
test("cover lies behind the thing, seen from the others, and nobody takes a place that is taken", () => {
  const posts = [
      { x: 10, y: 0, r: 0.4 },
      { x: 10, y: 8, r: 0.9 },
    ],
    foe = { x: 0, y: 0 },
    me = { x: 16, y: 2 },
    got = cover(me, foe, posts, [], [6, 30], () => true);
  assert.ok(got && Math.hypot(got.x, got.y) > Math.hypot(10, 8));
  const other = cover(me, foe, posts, [got], [6, 30], () => true);
  assert.ok(other && other.x > 10.9 && Math.abs(other.y) < 0.1);
  assert.equal(
    cover(me, foe, posts, [], [6, 30], () => false),
    null,
  );
});
test("a wall between two players hides them from each other", () => {
  assert.equal(
    clear({ x: 0, y: 0 }, { x: 20, y: 0 }, (x) => x > 9 && x < 10),
    false,
  );
  assert.equal(
    clear({ x: 0, y: 0 }, { x: 20, y: 0 }, (_, y) => y > 1),
    true,
  );
});
