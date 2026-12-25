import assert from "node:assert/strict";
import { test } from "node:test";
import { CALM, type Happens, long, next, pallor, posed, type Soul, type State } from "./soul.ts";

const quiet: Happens = { t: 0, fear: false, bite: false, shot: false, spared: false, calms: 6, turns: 4 };
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const live = (spared: boolean, seed: number): State[] => { const roll = dice(seed), seen: State[] = []; let soul: Soul = CALM; for (let t = 0; t < 120; t += 0.1) { soul = next(soul, { ...quiet, t, spared, fear: roll() < 0.1, bite: roll() < 0.05, shot: roll() < 0.05 }); if (seen.at(-1) !== soul.state) seen.push(soul.state); } return seen; };
test("a child, and whoever is with one, is never bitten, never turns and never falls", () => { for (let seed = 1; seed < 60; seed += 1) for (const state of live(true, seed)) assert.ok(state === "calm" || state === "flees", state); });
test("everybody else goes from the bite through the change to a zombie, in that order, and only a zombie falls", () => {
  for (let seed = 1; seed < 60; seed += 1) { const seen = live(false, seed), at = seen.indexOf("bitten"); assert.ok(at >= 0); assert.deepEqual(seen.slice(at), ["bitten", "turning", "zombie", "down"].slice(0, seen.length - at)); }
});
test("the change takes 3 to 5 seconds and the skin pales as it goes", () => {
  let soul: Soul = next(CALM, { ...quiet, bite: true });
  const shades: number[] = [], times: Partial<Record<State, number>> = {};
  for (let t = 0; soul.state !== "zombie"; t += 0.05) { soul = next(soul, { ...quiet, t }); times[soul.state] ??= t; shades.push(pallor(soul, t)); }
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
  assert.deepEqual([0.1, 2].map((t) => posed({ state: "down", since: 0, until: Infinity }, t)?.act), ["drop", "lie"]);
});
