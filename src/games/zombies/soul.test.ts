import assert from "node:assert/strict";
import { test } from "node:test";
import { CALM, type Happens, long, next, pallor, petted, posed, type Soul, type State } from "./soul.ts";

const quiet: Happens = { t: 0, fear: false, bite: false, shot: false, cures: false, spared: false, calms: 6, turns: 4 };
const dice = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const live = (spared: boolean, seed: number, cures = false): State[] => {
  const roll = dice(seed),
    seen: State[] = [];
  let soul: Soul = CALM;
  for (let t = 0; t < 120; t += 0.1) {
    soul = next(soul, { ...quiet, t, spared, cures, fear: roll() < 0.1, bite: roll() < 0.05, shot: roll() < 0.05 });
    if (seen.at(-1) !== soul.state) seen.push(soul.state);
  }
  return seen;
};
test("whoever the game spares is never bitten, never turns and never falls", () => {
  for (let seed = 1; seed < 60; seed += 1)
    for (const state of live(true, seed)) assert.ok(state === "calm" || state === "flees", state);
});
test("everybody else goes from the bite, or from lying there hit, through the change to a zombie, in that order, and only a zombie is gone for good", () => {
  const starts = new Set<State>();
  for (let seed = 1; seed < 60; seed += 1) {
    const seen = live(false, seed),
      at = seen.findIndex((s) => s === "bitten" || s === "hurt");
    assert.ok(at >= 0);
    starts.add(seen[at]);
    assert.deepEqual(seen.slice(at), [seen[at], "turning", "zombie", "down"].slice(0, seen.length - at));
  }
  assert.equal(starts.size, 2);
});
test("a hit that cures brings a zombie back: it runs off with its own colour and never lies there as one of the fallen", () => {
  for (let seed = 1; seed < 60; seed += 1) {
    const seen = live(false, seed, true);
    assert.ok(!seen.includes("down"));
    seen.forEach((s, k) => {
      if (s === "cured" && k + 1 < seen.length) assert.deepEqual([seen[k - 1], seen[k + 1]], ["zombie", "flees"]);
    });
  }
  const cured = next({ state: "zombie", since: 0, until: Infinity }, { ...quiet, t: 10, shot: true, cures: true });
  assert.deepEqual([pallor(cured, 10), pallor(cured, cured.until)], [1, 0]);
});
test("a dog lies while it changes, gets up as a zombie, and gets up again when it is cured", () => {
  const lies = (soul: Soul, t: number) => petted(soul, t);
  assert.deepEqual(lies({ state: "bitten", since: 5, until: 7 }, 5.1), { act: "fall", since: 5 });
  assert.ok((lies({ state: "turning", since: 7, until: 11 }, 7)?.since ?? 9) < 6);
  assert.equal(lies({ state: "zombie", since: 11, until: Infinity }, 11.1)?.back, true);
  assert.equal(lies({ state: "zombie", since: 11, until: Infinity }, 13), null);
  const cured = { state: "cured", since: 20, until: 24 } as const;
  assert.deepEqual([lies(cured, 21)?.back, lies(cured, 23.9)?.back], [undefined, true]);
});
test("the change takes 3 to 5 seconds and the skin pales as it goes", () => {
  let soul: Soul = next(CALM, { ...quiet, bite: true });
  const shades: number[] = [],
    times: Partial<Record<State, number>> = {};
  for (let t = 0; soul.state !== "zombie"; t += 0.05) {
    soul = next(soul, { ...quiet, t });
    times[soul.state] ??= t;
    shades.push(pallor(soul, t));
  }
  assert.ok(Math.abs((times.zombie ?? 0) - (times.turning ?? 0) - 4) < 0.1);
  assert.ok(shades.every((s, k) => !k || s >= shades[k - 1]));
  assert.equal(shades.at(-1), 1);
});
test("somebody frightened walks on once nothing has scared them for a while", () => {
  const runs = next(CALM, { ...quiet, fear: true });
  assert.equal(next(runs, { ...quiet, t: 5.9 }).state, "flees");
  assert.equal(next(runs, { ...quiet, t: 6 }).state, "calm");
  assert.equal(next(next(runs, { ...quiet, t: 5, fear: true }), { ...quiet, t: 10 }).state, "flees");
});
test("a new zombie gets up before it walks, and a shot one falls before it lies", () => {
  assert.equal(posed({ state: "zombie", since: 0, until: Infinity }, 0.1)?.act, "rise");
  assert.equal(posed({ state: "zombie", since: 0, until: Infinity }, long("rise") + 0.01), null);
  assert.deepEqual(
    [0.1, 2].map((t) => posed({ state: "down", since: 0, until: Infinity }, t)?.act),
    ["backs", "backs-lies"],
  );
});
test("a child turns only from a bite and recovers upright on the first hit", () => {
  for (let seed = 1; seed <= 300; seed += 1) {
    const t = dice(seed)() * 100,
      child = { ...quiet, t, gentle: true, cures: true };
    assert.equal(next(CALM, { ...child, shot: true }).state, "calm");
    const bitten = next(CALM, { ...child, bite: true }),
      turning = next(bitten, { ...child, t: bitten.until }),
      zombie = next(turning, { ...child, t: turning.until }),
      cured = next(zombie, { ...child, t: turning.until, shot: true });
    assert.deepEqual(
      [bitten.state, turning.state, zombie.state, cured.state],
      ["bitten", "turning", "zombie", "cured"],
    );
    assert.equal(posed(cured, cured.since), null);
  }
});

test("one who stands their ground is not made to flee and is calm from it at once", () => {
  const bold = { ...quiet, steady: true };
  assert.equal(next(CALM, { ...bold, fear: true }).state, "calm");
  const runs = next(CALM, { ...quiet, fear: true });
  assert.equal(next(runs, { ...bold, t: 0.1 }).state, "calm");
  const bitten = next(CALM, { ...bold, t: 1, bite: true }),
    turning = next(bitten, { ...bold, t: bitten.until }),
    zombie = next(turning, { ...bold, t: turning.until });
  assert.deepEqual([bitten.state, turning.state, zombie.state], ["bitten", "turning", "zombie"]);
});
