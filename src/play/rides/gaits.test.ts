import assert from "node:assert/strict";
import { test } from "node:test";
import { type Gait, gait, pace, still } from "./gaits.ts";

const long = { stand: 0, walk: 1.62, trot: 2.55, gallop: 3.96 };
const ridden = (speed: (t: number) => number, seconds: number, dt = 1 / 60) => {
  const p = still(),
    seen: Gait[] = [];
  for (let t = 0; t < seconds; t += dt) {
    pace(p, speed(t), dt, long);
    if (seen.at(-1) !== p.now) seen.push(p.now);
  }
  return { p, seen };
};
test("a horse goes through every gait on its way up and on its way down", () => {
  assert.deepEqual(ridden((t) => t * 2, 6).seen, ["stand", "walk", "trot", "gallop"]);
  assert.deepEqual(ridden((t) => Math.max(0, t < 5 ? t * 2 : 20 - t * 2), 12).seen, [
    "stand",
    "walk",
    "trot",
    "gallop",
    "trot",
    "walk",
    "stand",
  ]);
});
test("a pace between two gaits does not make it switch back and forth", () => {
  for (const [from, speed] of [
    ["walk", 2],
    ["trot", 2],
    ["trot", 5.5],
    ["gallop", 5.5],
  ] as const)
    assert.equal(gait(from, speed), from);
});
test("one stride covers the ground its hooves were made for", () => {
  const p = { now: "trot", was: "trot", mix: 1, stride: 0 } as const,
    own = { ...p };
  let far = 0;
  while (far < 2.55 * 0.5 - 1e-9) {
    pace(own, 3, 0.005, long);
    far += 0.015;
  }
  assert.ok(Math.abs(own.stride - 0.5) < 0.01, `${own.stride}`);
});
