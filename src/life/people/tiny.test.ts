import assert from "node:assert/strict";
import { test } from "node:test";
import { DataUtils, type Matrix4, Quaternion, Vector3 } from "three";
import { ages } from "../../play/character/ages.ts";
import { croucher } from "../../play/player/croucher.ts";
import { homes } from "../../play/police/escort-rules.ts";
import { holder } from "./arm-poses.ts";
import { person } from "./person.fixture.ts";
import { TINY, tiny } from "./tiny.ts";

const TALL = 1.72,
  SMALL = ages.toddler.size,
  body = person(TALL),
  { pose, of } = tiny(body),
  names = Object.keys(TINY) as (keyof typeof TINY)[];
const palm = (name: keyof typeof TINY, k: number, s: "l" | "r"): Vector3 => {
  const now = pose(name, k),
    hand = of(`hand_${s}`);
  return holder(body)
    .palm(s)
    .sub(body.rest[hand])
    .applyQuaternion(now.turn[hand])
    .add(now.at[hand])
    .multiplyScalar(SMALL);
};
test("no joint of a toddler goes into the ground, and nothing is missing", () => {
  for (const name of names)
    for (let k = 0; k < TINY[name].frames; k += 1) {
      const now = pose(name, k);
      for (const part of ["pelvis", "head", "calf_l", "calf_r", "foot_l", "foot_r", "hand_l", "hand_r"]) {
        const at = now.at[of(part)];
        assert.ok(Number.isFinite(at.x + at.y + at.z) && at.y > 0.02, `${name} ${k} ${part} ${at.y}`);
      }
    }
});
test("while it waddles its feet stay apart and one of them is always down", () => {
  for (const name of ["waddle", "run", "led", "carries"] as const)
    for (let k = 0; k < TINY[name].frames; k += 1) {
      const now = pose(name, k),
        l = now.at[of("foot_l")],
        r = now.at[of("foot_r")];
      assert.ok(l.x - r.x > 0.12, `${name} ${k}`);
      assert.ok(Math.min(l.y, r.y) < 0.16, `${name} ${k} ${Math.min(l.y, r.y)}`);
    }
});
test("the hand of a toddler who is led is in the hand of the officer beside it", () => {
  const officer = holder(person(1.8)),
    up = officer.palm("l").applyMatrix4(officer.armsOf("lead").get(officer.of("hand_l")) as Matrix4);
  for (const k of [0, 7, 14, 21]) {
    const own = palm("led", k, "r"),
      side = up.x - own.x;
    assert.ok(Math.abs(side - homes.beside) < 0.14, `beside it by ${side.toFixed(2)}`);
    assert.ok(Math.abs(up.y - own.y) < 0.14, `${up.y.toFixed(2)} and ${own.y.toFixed(2)}`);
  }
});
test("both hands are over its head when it holds a car", () => {
  for (const name of ["holds", "carries"] as const)
    for (const s of ["l", "r"] as const)
      for (let k = 0; k < TINY[name].frames; k += 4)
        assert.ok(palm(name, k, s).y > pose(name, k).at[of("head")].y * SMALL + 0.1);
});
test("it is still there when it moves while it does something without steps, such as floating or sneezing", () => {
  const parts = ["pelvis", "head", "foot_l", "foot_r"],
    rows = (name: keyof typeof TINY) =>
      Array.from({ length: TINY[name].frames }, (_, k) => {
        const now = pose(name, k);
        return [
          ...parts.flatMap((p) => now.turn[of(p)].clone().normalize().toArray()),
          ...now.at[of("pelvis")].toArray(),
        ];
      }).flat();
  for (const name of names) {
    const { frames, fps, speed } = TINY[name],
      act: [number, number, number, number] = [0, frames, fps, speed],
      one = croucher(
        {
          wide: parts.length * 4 + 3,
          acts: { wait: act, go: act, slide: act, lies: act, creeps: act },
          bones: parts,
          above: [-1, 0, 0, 0],
          rest: parts.flatMap((p) => body.rest[of(p)].toArray()),
          touches: [[2, 0, 0, 0, 0]],
        },
        Uint16Array.from(rows(name), (v) => DataUtils.toHalfFloat(v)),
      );
    const base = {
      cells: new Float32Array(parts.length * 12),
      turns: parts.map(() => new Quaternion()),
      hips: new Vector3(0, 1, 0),
      share: 0,
      sinks: 0,
    };
    for (let k = 0; k < 40; k += 1)
      for (const much of [0.5, 1])
        assert.ok(
          one
            .step(1 / 60, base, { much, lies: 0, slides: 0, since: 0, speed: 1.2, back: false })
            .cells.every(Number.isFinite),
          name,
        );
  }
});
