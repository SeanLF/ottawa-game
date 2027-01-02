import assert from "node:assert/strict";
import { test } from "node:test";
import { measuring } from "./measure.ts";
import type { Choice } from "./rules.ts";

const rig = (still = false) => {
  const told: string[] = [],
    judged: number[] = [];
  let choice: Choice = "automatic";
  const meter = measuring({
    choice: () => choice,
    still,
    beat: { rate: () => 60, held: () => false },
    fair: (fps) => Math.round(fps),
    judged: (fps) => judged.push(fps),
    offer: () => told.push("offer"),
    tell: (fps) => told.push(fps.toFixed(0)),
  });
  const run = (frames: number, ms: number, running = true): void => {
    for (let k = 0; k < frames; k += 1) meter.frame(ms, running);
  };
  return {
    meter,
    run,
    told,
    judged,
    chooses: (next: Choice) => {
      choice = next;
    },
  };
};

test("every 45 frames Automatic is judged and the speed is told", () => {
  const { run, told, judged } = rig();
  run(44, 20);
  assert.deepEqual(told, []);
  run(1, 20);
  assert.deepEqual(told, ["50"]);
  assert.deepEqual(judged, [50]);
});

test("a pause, a reset or another choice starts the count again", () => {
  const { meter, run, told, chooses } = rig();
  run(44, 20);
  run(1, 20, false);
  run(44, 20);
  meter.reset();
  run(44, 20);
  chooses("low");
  run(44, 20);
  assert.deepEqual(told, []);
  run(1, 20);
  assert.deepEqual(told, ["50"]);
});

test("a slow game on a chosen detail is offered a lower one once", () => {
  const { run, told, judged, chooses } = rig();
  chooses("high");
  run(45 * 60, 50);
  assert.equal(told.filter((one) => one === "offer").length, 1);
  assert.deepEqual(judged, []);
});

test("a still picture is told its speed and nothing else", () => {
  const { run, told, judged } = rig(true);
  run(45, 50);
  assert.deepEqual(told, ["20"]);
  assert.deepEqual(judged, []);
});
