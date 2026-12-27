import assert from "node:assert/strict";
import { test } from "node:test";
import { type Cue, type Drive, drives, type Frame, mix, PARKED, pitched, voiceOf, VOICES } from "./hum.ts";

test("an engine climbs through a gear, drops at the next one, and never leaves its range", () => {
  for (const voice of Object.values(VOICES)) {
    const at = (v: number): number => pitched(voice, v, 1);
    assert.equal(at(0), voice.idle);
    for (const top of voice.gears.slice(0, -1)) assert.ok(at(top - 0.1) > at(top + 0.1) + 5, `${top}`);
    for (let v = 0; v < 80; v += 0.5) assert.ok(at(v) >= voice.idle && at(v) <= voice.red);
  }
});

test("the recordings of an engine hand over to each other at one strength", () => {
  const { loops } = VOICES.motor;
  for (let turns = 5; turns < 90; turns += 0.7) {
    const shares = mix(loops, turns),
      heard = shares.filter((s) => s > 0.001);
    assert.ok(heard.length <= 2 && Math.abs(shares.reduce((all, s) => all + s * s, 0) - 1) < 0.01, `${turns}`);
  }
  loops.forEach((at, k) => {
    assert.ok(mix(loops, at)[k] > 0.99);
  });
});

test("only a make with that engine sounds electric, and a hybrid has both", () => {
  assert.equal(voiceOf("motor", { runs: "electric", launch: 9 }), VOICES.electric);
  assert.equal(voiceOf("motor", { runs: "diesel", launch: 5 }), VOICES.heavy);
  assert.equal(voiceOf("heavy"), VOICES.heavy);
  assert.equal(voiceOf("motor"), VOICES.motor);
  assert.ok(voiceOf("motor", { runs: "hybrid", launch: 8 }).under);
  assert.ok(voiceOf("motor", { runs: "gas", launch: 12 }).pops && !voiceOf("motor", { runs: "gas", launch: 6 }).pops);
});

/** A drive at 60 pictures a second: what is heard, in order. */
const drive = (parts: readonly [seconds: number, frame: (t: number) => Frame][]): Cue[] => {
  let was: Drive = PARKED;
  const all: Cue[] = [];
  for (const [seconds, frame] of parts)
    for (let k = 0; k < seconds * 60; k += 1) {
      const [next, cues] = drives(was, frame(k / 60), 1 / 60);
      was = next;
      all.push(...cues);
    }
  return all;
};
const car = VOICES.motor,
  at = (speed: number, gas: number, hand = false): Frame => ({ voice: car, speed, gas, hand });

test("what he does is heard once, when he does it", () => {
  const heard = drive([
    [1, () => at(0, 0)],
    [4, (t) => at(t * 5, 1)],
    [2, () => at(20, 0)],
    [2, (t) => at(Math.max(0, 20 - t * 12), 0)],
    [1, () => at(0, 0)],
    [0.1, () => ({ voice: null, speed: 0, gas: 0 })],
  ]);
  assert.deepEqual(
    heard.filter((c) => c !== "shift"),
    ["in", "pull", "lift", "brake", "halt", "out"],
  );
  assert.equal(heard.filter((c) => c === "shift").length >= 2, true);
});

test("who is thrown off at speed hears no door, and the hand brake clicks once", () => {
  assert.deepEqual(
    drive([
      [1, () => at(5, 0.3, false)],
      [1, () => at(5, 0.3, true)],
      [0.1, () => ({ voice: null, speed: 0, gas: 0 })],
    ]).filter((c) => c !== "shift"),
    ["in", "hand"],
  );
});
