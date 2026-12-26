import assert from "node:assert/strict";
import { test } from "node:test";
import levels from "./levels.json" with { type: "json" };
import { first, sample } from "./rules.ts";

test("Automatic keeps full detail without a weak signal, and explicit choices win", () => {
  assert.equal(first("automatic", {}).level, "high");
  assert.equal(first("automatic", { memory: 8, threads: 8 }).level, "high");
  assert.equal(first("automatic", { handheld: true }).level, "medium");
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
