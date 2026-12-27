import assert from "node:assert/strict";
import { test } from "node:test";
import { begins, type Match, next, pulls, TUG } from "./match.ts";

const lots = (s: number) => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
/** Plays one round, he taps so many times a second. */
const round = (seed: number, side: 1 | -1 | 0, taps: number): { m: Match; t: number } => {
  const chance = lots(seed * 7919 + 3),
    m = begins(chance);
  let t = 0,
    due = 0;
  for (; t < 200 && m.phase !== "won"; t += 1 / 60) {
    if (taps && (due += taps / 60) >= 1) {
      due -= 1;
      pulls(m);
    }
    next(m, side, 1 / 60, chance);
  }
  return { m, t };
};
const seeds = Array.from({ length: 200 }, (_, k) => k + 1),
  won = (side: 1 | -1, taps: number): number =>
    seeds.filter((s) => round(s, side, taps).m.winner === side).length / seeds.length;
test("whoever taps three times a second wins, whoever only holds the rope loses", () => {
  for (const side of [1, -1] as const) {
    assert.ok(won(side, 3) > 0.9, `${won(side, 3)}`);
    assert.ok(won(side, 0) < 0.1, `${won(side, 0)}`);
  }
});
test("without him both sides win about as often, and a round never lasts long", () => {
  const all = seeds.map((s) => round(s, 0, 0)),
    first = all.filter(({ m }) => m.winner === 1).length / all.length;
  assert.ok(first > 0.35 && first < 0.65, String(first));
  assert.ok(
    all.every(({ t }) => t > TUG.ready + 4 && t < 75),
    String(Math.max(...all.map(({ t }) => t))),
  );
});
test("after a round they rest and begin again in the middle", () => {
  const chance = lots(5),
    m = begins(chance);
  let rounds = 0,
    was: Match["phase"] = m.phase;
  for (let t = 0; t < 600; t += 1 / 30) {
    next(m, 0, 1 / 30, chance);
    if (m.phase === "pulls" && was === "ready") {
      rounds += 1;
      assert.equal(m.at, 0);
    }
    was = m.phase;
  }
  assert.ok(rounds > 6, String(rounds));
});
