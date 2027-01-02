import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { person } from "../../../life/people/person.fixture.ts";
import { armed } from "./hand-grips.ts";

test("both hands meet at the grip, straight ahead of the eye and below it", () => {
  const body = person(1.8),
    { of, held, eye, moved } = armed(body);
  for (const s of ["l", "r"]) {
    const knuckle = body.rest[of(`middle_01_${s}`)].clone().applyMatrix4(moved[of(`hand_${s}`)]);
    assert.ok(knuckle.distanceTo(held) < 0.12, `${s} ${knuckle.distanceTo(held).toFixed(3)}`);
  }
  assert.ok(Math.abs(held.x - eye.x) < 1e-6 && held.y < eye.y && held.z > eye.z + 0.3);
});
test("the gun is within reach: elbows a little bent, wrists not folded, forearms from below on either side", () => {
  const body = person(1.8),
    { of, moved } = armed(body),
    at = (n: string, by: string) => body.rest[of(n)].clone().applyMatrix4(moved[of(by)]);
  for (const [s, sign] of [
    ["l", 1],
    ["r", -1],
  ] as const) {
    const wrist = at(`hand_${s}`, `hand_${s}`),
      elbow = at(`lowerarm_${s}`, `lowerarm_${s}`),
      bend =
        (wrist
          .clone()
          .sub(elbow)
          .angleTo(at(`middle_01_${s}`, `hand_${s}`).sub(wrist)) *
          180) /
        Math.PI;
    const reach = (at(`upperarm_${s}`, `upperarm_${s}`).sub(elbow).angleTo(wrist.clone().sub(elbow)) * 180) / Math.PI;
    assert.ok(bend < 55, `${s} wrist ${bend.toFixed(0)}`);
    assert.ok(reach < 163, `${s} elbow ${reach.toFixed(1)}`);
    assert.ok(elbow.y < wrist.y && elbow.x * sign > wrist.x * sign);
  }
});
test("no arm is stretched", () => {
  const body = person(1.8),
    { of, moved } = armed(body),
    at = (n: string, by: string) => body.rest[of(n)].clone().applyMatrix4(moved[of(by)]);
  for (const s of ["l", "r"]) {
    assert.ok(at(`lowerarm_${s}`, `upperarm_${s}`).distanceTo(at(`lowerarm_${s}`, `lowerarm_${s}`)) < 0.01);
    assert.ok(at(`hand_${s}`, `lowerarm_${s}`).distanceTo(at(`hand_${s}`, `hand_${s}`)) < 0.01);
    assert.ok(at(`hand_${s}`, `hand_${s}`).distanceTo(new Vector3()) > 0.5);
  }
});
