import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { ACTS, BARS, CANE, elder, gripAt, tipAt, treads } from "./elder.ts";
import { holder } from "./holds.ts";
import { person } from "./person.fixture.ts";

const { frames, fps, speed } = ACTS.cane,
  TALL = [1.62, 1.72, 1.82],
  /** From the middle of the hand to its palm, and a little. */ THICK = 0.04;
const palmOf = (tall: number, act: keyof typeof ACTS, k: number, s: "l" | "r") => {
  const body = person(tall),
    { pose, of } = elder(body),
    now = pose(act, k),
    hand = of(`hand_${s}`),
    rest = body.rest[hand];
  return holder(body).palm(s).sub(rest).applyQuaternion(now.turn[hand]).add(now.at[hand]);
};
test("a foot or a cane that is on the ground stays where it is while the body goes on, and a foot always is", () => {
  for (let k = 0; k < frames; k += 1) {
    const u = k / frames,
      next = (k + 1) / frames,
      all = [treads(u), treads((u + 0.5) % 1)];
    assert.ok(all.some(({ y }) => y === 0));
    if (treads(u).y === 0 && treads(next % 1).y === 0 && next < 0.68) {
      assert.ok(Math.abs(treads(u).z - treads(next).z - speed / fps) < 0.002);
      assert.ok(Math.abs(tipAt(u)[2] - tipAt(next)[2] - speed / fps) < 0.002);
      assert.equal(tipAt(u)[1], 0);
    }
  }
});
test("the hand is on top of the cane in every frame, and the cane keeps its length", () => {
  for (const tall of TALL)
    for (let k = 0; k < frames; k += 1) {
      const at = palmOf(tall, "cane", k, "r"),
        tip = new Vector3(...tipAt(k / frames));
      assert.ok(
        at.distanceTo(new Vector3(...gripAt(k / frames))) < THICK,
        `${tall} ${k} ${at.distanceTo(new Vector3(...gripAt(k / frames))).toFixed(3)}`,
      );
      assert.ok(Math.abs(at.distanceTo(tip) - CANE.long) < THICK);
    }
  for (const tall of TALL) assert.ok(palmOf(tall, "cane-stand", 3, "r").distanceTo(new Vector3(...gripAt(-1))) < THICK);
});
test("both hands stay on the bars of the walker", () => {
  for (const tall of TALL)
    for (const act of ["rolls", "rolls-stand"] as const)
      for (let k = 0; k < ACTS[act].frames; k += 3)
        for (const [s, sign] of [
          ["l", 1],
          ["r", -1],
        ] as const) {
          const at = palmOf(tall, act, k, s);
          assert.ok(
            at.distanceTo(new Vector3(sign * BARS.side, BARS.high, BARS.ahead)) < THICK,
            `${tall} ${act} ${k} ${at.toArray().map((q) => q.toFixed(2))}`,
          );
        }
});
test("no leg is stretched out straight, no foot goes into the ground", () => {
  for (const tall of TALL) {
    const body = person(tall),
      { pose, of } = elder(body);
    for (const act of Object.keys(ACTS) as (keyof typeof ACTS)[])
      for (let k = 0; k < ACTS[act].frames; k += 1) {
        const now = pose(act, k);
        assert.ok(now.bend.knee < 3.13, `${act} ${k} ${now.bend.knee.toFixed(2)}`);
        for (const s of ["l", "r"]) assert.ok(now.at[of(`foot_${s}`)].y > 0.04);
      }
  }
});
