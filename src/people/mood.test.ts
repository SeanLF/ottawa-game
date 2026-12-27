import assert from "node:assert/strict";
import { test } from "node:test";
import rows from "./mood.json" with { type: "json" };
import { attends, blinks, type Met, type Mood, moodOf } from "./mood.ts";

const seeds = Array.from({ length: 200 }, (_, k) => k * 7 + 1),
  mood = (t: number, seed: number, met: Met | null = null, talks = 0): Mood =>
    moodOf(t, seed, met, talks, { lids: 0, mouth: 0, jaw: 0, round: 0, brow: 0, aside: 0, up: 0 });
/** When the lids of somebody go down past the half, over a minute. */
const shuts = (seed: number): number[] => {
  const at: number[] = [];
  for (let t = 0, was = 0; t < 60; t += 0.01) {
    const now = blinks(t, seed);
    if (now > 0.5 && was <= 0.5) at.push(t);
    was = now;
  }
  return at;
};
test("everybody blinks every two to six seconds, and not all at once", () => {
  const all = seeds.slice(0, 40).map(shuts);
  for (const at of all)
    assert.ok(
      at.length >= 60 / rows.blink.every[1] - 1 && at.length <= (60 / rows.blink.every[0]) * 1.5,
      `${at.length} in a minute`,
    );
  assert.ok(new Set(all.map((at) => at[0].toFixed(1))).size > 15);
});
test("a blink is over in a third of a second, and the eyes stay open between", () => {
  for (const s of seeds) {
    let shut = 0;
    for (let t = 0; t < 30; t += 0.02) if (blinks(t, s) > 0.02) shut += 0.02;
    assert.ok(shut / 30 < 0.2);
  }
});
test("eyes meet his when he stands before them, and never when he is behind or far away", () => {
  const near = { far: 2, aside: 0.3, up: 0.05 },
    met = seeds.filter((s) => attends(5, s, near));
  assert.ok(Math.abs(met.length / seeds.length - rows.meets.share) < 0.12);
  for (const s of met) assert.ok(Math.abs(mood(5, s, near).aside - 0.3) < 0.03);
  for (const s of seeds) {
    assert.ok(!attends(5, s, { ...near, aside: 2.4 }));
    assert.ok(!attends(5, s, { ...near, far: 9 }));
  }
});
test("no eye turns out of its lids", () => {
  for (const s of seeds)
    for (const aside of [-1.09, 1.09]) {
      const m = mood(3, s, { far: 1, aside, up: 1.2 });
      assert.ok(Math.abs(m.aside) <= rows.meets.most + 0.021 && m.up <= rows.meets.high);
    }
});
test("lids go up and down with the eyes", () => {
  for (const s of seeds.filter((q) => attends(5, q, { far: 2, aside: 0, up: 0 }) && blinks(5, q) === 0))
    assert.ok(mood(5, s, { far: 2, aside: 0, up: 0.13 }).lids < mood(5, s, { far: 2, aside: 0, up: -0.13 }).lids - 0.1);
});
test("a mouth moves only while somebody speaks", () => {
  for (const s of seeds) assert.equal(mood(4, s).jaw + mood(4, s).round, 0);
  for (const s of seeds.slice(0, 40)) {
    const open = Array.from({ length: 100 }, (_, k) => mood(k / 30, s, null, 1).jaw);
    assert.ok(Math.max(...open) > 0.1 && Math.min(...open) < 0.02 && Math.max(...open) <= rows.talk.jaw);
  }
});
test("faces at rest differ", () => {
  assert.ok(new Set(seeds.map((s) => mood(0, s).mouth.toFixed(2))).size > 30);
});
