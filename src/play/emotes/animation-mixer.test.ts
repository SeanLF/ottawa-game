import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { Matrix4, Quaternion, Vector3 } from "three";
import { mixer, type Sheet } from "./animation-mixer.ts";

const at = (kind: string) => new URL(`../../builder/page/models/folk/me-emotes-1.${kind}`, import.meta.url),
  there = existsSync(at("json")),
  moves = () => {
    const sheet = JSON.parse(readFileSync(at("json"), "utf8")) as Sheet,
      raw = readFileSync(at("bones"));
    return {
      sheet,
      mixes: mixer(sheet, new Uint16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))),
    };
  },
  UP = new Vector3(0, 1, 0);
const palms = (stands: number, looks: number): [left: Vector3, right: Vector3] => {
  const { sheet, mixes } = moves(),
    turned = new Quaternion().setFromAxisAngle(UP, stands),
    base = {
      turns: sheet.bones.map(() => turned.clone()),
      hips: new Vector3().fromArray(sheet.rest),
      share: 0,
      sinks: 0,
    },
    { cells } = mixes(base, { id: "fingers", t: 1.3, ends: 9 }, { aside: looks, tilt: 0, own: true }),
    back = new Quaternion().setFromAxisAngle(UP, -looks);
  return ["hand_l", "hand_r"].map((name, side) => {
    const c = cells.slice(sheet.bones.indexOf(name) * 12),
      place = new Matrix4().set(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], c[8], c[9], c[10], c[11], 0, 0, 0, 1);
    return new Vector3()
      .fromArray(sheet.hands[side * 3])
      .applyMatrix4(place)
      .applyQuaternion(back);
  }) as [Vector3, Vector3];
};
for (const [stands, looks] of [
  [0, 0],
  [0, 0.5],
  [0, -0.5],
  [0.3, 0],
])
  test(`both hands come up level and equally far when the body stands at ${stands} and he looks ${looks} aside`, {
    skip: !there,
  }, () => {
    const [left, right] = palms(stands, looks);
    assert.ok(Math.abs(left.z - right.z) < 0.03, `one hand is ${(left.z - right.z).toFixed(3)} m nearer`);
    assert.ok(Math.abs(left.y - right.y) < 0.03, `one hand is ${(left.y - right.y).toFixed(3)} m higher`);
  });
