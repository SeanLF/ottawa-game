import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { holder } from "./arm-poses.ts";
import { ABOVE, BELOW, rider, SEAT, SMALL } from "./parents.ts";
import { person } from "./person.fixture.ts";

const below = person(1.72),
  above = person(1.32),
  { pose, of } = rider(above),
  joint = (name: string) => below.rest[below.names.indexOf(name)],
  seat = joint("head")
    .clone()
    .add(new Vector3(...SEAT)),
  up = (p: Vector3) => p.clone().multiplyScalar(SMALL).add(seat);
const off = (p: Vector3, a: Vector3, b: Vector3): number => {
  const way = b.clone().sub(a),
    t = Math.max(0, Math.min(1, p.clone().sub(a).dot(way) / way.lengthSq()));
  return p.distanceTo(a.clone().addScaledVector(way, t));
};
test("the hands below hold the child's shins, at every moment", () => {
  const own = holder(below);
  for (let k = 0; k < ABOVE.high.frames; k += 1) {
    const p = pose("high", k);
    for (const s of ["l", "r"] as const) {
      const m = own.armsOf("shoulders", BELOW.shoulders.arms).get(own.of(`hand_${s}`));
      assert.ok(m);
      const far = off(own.palm(s).applyMatrix4(m), up(p.at[of(`calf_${s}`)]), up(p.at[of(`foot_${s}`)]));
      assert.ok(far < 0.075, `${s} ${far.toFixed(3)}`);
    }
  }
});
test("the child sits astride the neck, higher than the head below it, and its hands are on that head", () => {
  const p = pose("high", 0),
    head = joint("head")
      .clone()
      .add(new Vector3(0, 0.13, 0.01));
  assert.ok(up(p.at[of("head")]).y > head.y + 0.1);
  for (const [s, sign] of [
    ["l", 1],
    ["r", -1],
  ] as const) {
    assert.ok(off(joint("neck_01"), up(p.at[of(`thigh_${s}`)]), up(p.at[of(`calf_${s}`)])) > 0.075);
    assert.ok(sign * up(p.at[of(`calf_${s}`)]).x > 0.09 && up(p.at[of(`calf_${s}`)]).z > joint("neck_01").z + 0.05);
    assert.ok(
      up(p.at[of(`calf_${s}`)]).y < joint("neck_02").y + 0.02 && up(p.at[of(`foot_${s}`)]).y < joint("neck_01").y - 0.1,
      "the legs hang below the face",
    );
    const wrist = above.rest[of(`hand_${s}`)],
      knuckle = above.rest[of(`middle_01_${s}`)]
        .clone()
        .sub(wrist)
        .applyQuaternion(p.turn[of(`hand_${s}`)])
        .add(p.at[of(`hand_${s}`)]),
      far = up(knuckle).distanceTo(head);
    assert.ok(far > 0.06 && far < 0.16, far.toFixed(3));
  }
});
