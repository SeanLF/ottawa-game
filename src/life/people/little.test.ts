import assert from "node:assert/strict";
import { test } from "node:test";
import type { Matrix4, Vector3 } from "three";
import { ages } from "../../play/character/ages.ts";
import { homes } from "../../play/police/escort-rules.ts";
import { holder } from "./arm-poses.ts";
import { LITTLE, little } from "./little.ts";
import { person } from "./person.fixture.ts";

const TALL = 1.72,
  SMALL = ages.child.size,
  body = person(TALL),
  { pose, of } = little(body),
  names = Object.keys(LITTLE) as (keyof typeof LITTLE)[];
const palm = (name: keyof typeof LITTLE, k: number, s: "l" | "r"): Vector3 => {
  const now = pose(name, k),
    hand = of(`hand_${s}`);
  return holder(body)
    .palm(s)
    .sub(body.rest[hand])
    .applyQuaternion(now.turn[hand])
    .add(now.at[hand])
    .multiplyScalar(SMALL);
};
test("no joint of a child goes into the ground, and nothing is missing", () => {
  for (const name of names)
    for (let k = 0; k < LITTLE[name].frames; k += 1) {
      const now = pose(name, k);
      for (const part of ["pelvis", "head", "calf_l", "calf_r", "foot_l", "foot_r", "hand_l", "hand_r"]) {
        const at = now.at[of(part)];
        assert.ok(Number.isFinite(at.x + at.y + at.z) && at.y > 0.02, `${name} ${k} ${part} ${at.y}`);
      }
    }
});
test("who sits has his hips on the ground, his legs before him and his hands beside him", () => {
  const now = pose("sits", 0),
    hips = now.at[of("pelvis")];
  assert.ok(hips.y < 0.15);
  for (const s of ["l", "r"] as const) {
    assert.ok(now.at[of(`foot_${s}`)].z - hips.z > 0.6);
    assert.ok(palm("sits", 0, s).y < 0.08);
  }
});
test("the hand of a child who is led is in the hand of the officer beside it", () => {
  const officer = holder(person(1.8)),
    up = officer.palm("l").applyMatrix4(officer.armsOf("lead").get(officer.of("hand_l")) as Matrix4);
  for (const k of [0, 6, 12, 18]) {
    const own = palm("led", k, "r"),
      side = up.x - own.x;
    assert.ok(Math.abs(side - homes.beside) < 0.12, `beside him by ${side.toFixed(2)}`);
    assert.ok(Math.abs(up.y - own.y) < 0.14, `${up.y.toFixed(2)} and ${own.y.toFixed(2)}`);
  }
});
