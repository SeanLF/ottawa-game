import assert from "node:assert/strict";
import { test } from "node:test";
import { type Acts, type Gait, gait, pace, rungOf, shown, STEPS } from "./gait.ts";

const acts: Acts = {
  walk: [0, 26, 24, 1.402],
  run: [26, 23, 30, 3.075],
  stand: [49, 142, 8, 0],
  look: [191, 72, 8, 0],
  swift: [284, 24, 33.333, 5.283],
  sprint: [308, 24, 30, 6.232],
  left: [332, 25, 30, 0],
  right: [357, 25, 30, 0],
};
const go = (g: Gait, speed: number, seconds: number, fps = 60, top?: number): Gait => {
  for (let k = 0; k < Math.round(seconds * fps); k += 1) pace(g, acts, speed, false, 1 / fps, false, top);
  return g;
};
const long = (name: keyof Acts): number => {
  const [, count, fps, own] = acts[name];
  return (own * count) / fps;
};
/** How much of each act is seen. */
const parts = (g: Gait): Map<string, number> => {
  const { a, b, k } = shown(g, acts),
    all = new Map([[a as string, 1 - k]]);
  all.set(b, (all.get(b) ?? 0) + k);
  return all;
};
test("the ground goes by under his feet as fast as he goes, from a stroll to a sprint and at any frame rate", () => {
  for (const speed of [0.6, 1.4, 1.9, 3.1, 5, 8, 12])
    for (const fps of [30, 60, 120]) {
      const g = go(gait(), speed, 2, fps),
        { a, k } = shown(g, acts),
        before = g.phase;
      assert.equal(k, 0, `${speed} m/s is no mix`);
      go(g, speed, 0.2, fps);
      const rounds = (g.phase - before + 1) % 1;
      assert.ok(Math.abs(rounds * long(a) - speed * 0.2) < 1e-6, `${speed} m/s: ${(rounds * long(a)) / 0.2}`);
    }
});
test("he walks, jogs, runs and sprints as he gets faster, and never the other way round", () => {
  assert.deepEqual(
    [1.4, 3.1, 5, 12].map((v) => STEPS[rungOf(v)]),
    ["walk", "run", "swift", "sprint"],
  );
  let was = 0;
  for (let v = 0; v < 13; v += 0.01) {
    const now = rungOf(v);
    assert.ok(now >= was);
    was = now;
  }
});
test("starting, speeding up, a dead stop and a start in the middle of it: no act comes or goes at once", () => {
  const g = gait(),
    told: [speed: number, seconds: number][] = [
      [0, 0.5],
      [0.5, 0.05],
      [3, 0.1],
      [5, 0.4],
      [12, 0.13],
      [0, 0.6],
      [6.5, 1],
      [0, 0.1],
      [4, 0.5],
      [2.4, 0.5],
      [0, 1],
    ];
  let was = parts(g);
  for (const [speed, seconds] of told)
    for (let k = 0; k < seconds * 120; k += 1) {
      pace(g, acts, speed, false, 1 / 120);
      const now = parts(g);
      for (const name of new Set([...was.keys(), ...now.keys()]))
        assert.ok(
          Math.abs((now.get(name) ?? 0) - (was.get(name) ?? 0)) < 0.12 || g.mix > 0.9,
          `${name} at ${speed} m/s`,
        );
      was = now;
    }
  assert.equal(shown(g, acts).a, "stand");
});
test("from one way to go to the next his steps go on where they were", () => {
  const g = go(gait(), 1.4, 0.8);
  for (let speed = 1.4; speed < 12; speed += 7 / 60) {
    const was = g.phase;
    pace(g, acts, speed, false, 1 / 60);
    assert.ok((g.phase - was + 1) % 1 < 0.06);
  }
  assert.equal(shown(g, acts).a, "sprint");
});
test("whoever has no pictures of a sprint is not asked for one", () => {
  const g = go(gait(), 12, 1);
  pace(g, acts, 12, false, 1 / 60, false, 1);
  assert.deepEqual([...parts(g).keys()], ["run"]);
});
test("backwards his steps go back", () => {
  const g = go(gait(), 1.4, 1),
    was = g.phase;
  pace(g, acts, 1.4, false, 1 / 60, true);
  assert.ok((was - g.phase + 1) % 1 < 0.1);
});
test("a step round comes and goes softly, and he walks out of the middle of it", () => {
  const g = go(gait(), 0, 1),
    turn = { side: "left" as const, t: 0 };
  let was = parts(g);
  for (let k = 0; k < 90; k += 1) {
    turn.t = Math.min(1, k / 80);
    pace(g, acts, k < 60 ? 0 : 1.4, false, 1 / 120, false, 3, k < 60 ? turn : null);
    const now = parts(g);
    if (k !== 60)
      for (const name of new Set([...was.keys(), ...now.keys()]))
        assert.ok(Math.abs((now.get(name) ?? 0) - (was.get(name) ?? 0)) < 0.12, `${name} ${k}`);
    if (k === 59) assert.deepEqual([shown(g, acts).a, shown(g, acts).k], ["left", 0]);
    was = now;
  }
  assert.equal(shown(g, acts).a, "walk");
});
test("standing still you look around after a while and then stand again", () => {
  const g = go(gait(), 0, 9.5);
  assert.equal(shown(g, acts).a, "look");
  assert.equal(shown(go(g, 0, 9.2), acts).a, "stand");
});
