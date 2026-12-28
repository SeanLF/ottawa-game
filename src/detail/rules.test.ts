import assert from "node:assert/strict";
import { test } from "node:test";
import levels from "./levels.json" with { type: "json" };
import { bounds, first, needsOffer, sample, typical } from "./rules.ts";

test("Automatic keeps full detail without a weak signal, and explicit choices win", () => {
  assert.equal(first("automatic", {}).level, "high");
  assert.equal(first("automatic", { memory: 8, threads: 8 }).level, "high");
  assert.equal(first("automatic", { handheld: true }).level, "low");
  assert.equal(first("automatic", { saveData: true }).level, "medium");
  assert.equal(first("automatic", { threads: 2 }).level, "low");
  assert.equal(first("high", { memory: 2, saveData: true }).level, "high");
});

test("Automatic ignores a short stall and waits longer before retrying a failed level", () => {
  const { slowSeconds, fastSeconds, retrySeconds } = levels.automatic;
  const high = first("automatic", {});
  const a = sample(high, 30, slowSeconds - 1);
  assert.equal(a.level, "high");
  assert.equal(sample(a, 52, 1).slow, 0);
  const down = sample(a, 30, 1);
  assert.equal(down.level, "medium");
  const waiting = sample(down, 60, fastSeconds + retrySeconds - 1);
  assert.equal(waiting.level, "medium");
  assert.equal(sample(waiting, 60, 1).level, "high");
  assert.equal(sample(sample(down, 60, fastSeconds), 52, 1).fast, 0);
});

test("a tablet stays with the small city however fast it runs", () => {
  assert.equal(sample(first("automatic", { handheld: true }), 60, 1000, bounds({ handheld: true })).level, "low");
});

test("a detail offer ignores one bad second and recognizes sustained, repeated, and worsening slowness", () => {
  const seconds = (n: number, fps: number, spikes = 0) =>
    Array.from({ length: n }, () => ({ fps, spikes, seconds: 1 }));
  assert.equal(needsOffer([...seconds(59, 60), ...seconds(1, 12, 4)]), false);
  assert.equal(needsOffer(seconds(12, 38)), true);
  assert.equal(needsOffer([...seconds(15, 60), ...seconds(5, 51, 3)]), true);
  assert.equal(needsOffer([...seconds(15, 60), ...seconds(30, 54), ...seconds(15, 49)]), true);
  assert.equal(needsOffer(seconds(60, 55)), false);
});
test("a strong computer never drops below medium, a weak one soon does", () => {
  const after = (seconds: number, signals: Parameters<typeof bounds>[0]) => {
    let now = first("automatic", { memory: 8, threads: 10 });
    for (let k = 0; k < seconds; k += 1) now = sample(now, 20, 1, bounds(signals));
    return now.level;
  };
  assert.equal(after(1000, { threads: 8 }), "medium");
  assert.equal(after(levels.automatic.slowSeconds * 2, { memory: 4, threads: 4 }), "low");
});
test("a few long stalls do not make a fast computer look slow, steady slowness does", () => {
  assert.ok(typical([...Array.from({ length: 41 }, () => 16.7), 500, 300, 200, 200]) > 59);
  assert.ok(typical(Array.from({ length: 45 }, () => 30)) < 34);
  assert.ok(typical(Array.from({ length: 45 }, (_, k) => (k < 20 ? 33.3 : 16.7))) < levels.automatic.slowFps);
});
