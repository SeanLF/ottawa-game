import assert from "node:assert/strict";
import { test } from "node:test";
import { type Does, pulse } from "./audio-watchdog.ts";

const run = (
  looks: [state: string, clock: number, t: number, pressed?: boolean][],
): { all: Does[]; beats: boolean } => {
  let now = pulse();
  const all = looks.map(([state, clock, t, pressed = false]) => {
    const { next, does } = now(state, clock, t, pressed);
    now = next;
    return does;
  });
  return { all, beats: now.moves };
};
test("a clock that goes on is left alone, however often he taps", () =>
  assert.deepEqual(
    run([
      ["running", 0, 0],
      ["running", 1, 1000],
      ["running", 1.01, 1010, true],
      ["running", 1.01, 1011, true],
      ["running", 2, 2000],
    ]),
    { all: ["none", "none", "none", "none", "none"], beats: true },
  ));
test("a context that says running while its clock stands still is started again, and once more at the next tap", () =>
  assert.deepEqual(
    run([
      ["running", 5, 0],
      ["running", 5, 1000],
      ["running", 5, 1100, true],
      ["running", 6, 2100],
    ]),
    { all: ["none", "restarts", "restarts", "none"], beats: true },
  ));
test("after a call or another app it is resumed", () => {
  assert.deepEqual(run([["interrupted", 5, 0]]).all, ["resumes"]);
  assert.deepEqual(
    run([
      ["running", 5, 0],
      ["running", 6, 1000],
      ["suspended", 6, 2000],
    ]).all,
    ["none", "none", "resumes"],
  );
});
test("it is asked to resume until it runs, not only once", () =>
  assert.deepEqual(
    run([
      ["running", 5, 0],
      ["running", 6, 1000],
      ["suspended", 6, 2000],
      ["suspended", 6, 3000],
    ]).all,
    ["none", "none", "resumes", "resumes"],
  ));
test("before the first tap nothing is asked of it", () =>
  assert.deepEqual(
    run([
      ["suspended", 0, 0],
      ["suspended", 0, 1000],
    ]).all,
    ["none", "none"],
  ));
