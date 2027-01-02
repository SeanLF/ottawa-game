import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { Vector3 } from "three";
import { LIMBS, type Limb, piecesOf, placed } from "../../life/physics/ragdoll-pieces.ts";
import { MOVES } from "./gait.ts";
import { type Jumps, jumper, type Steps } from "./jumper.ts";

const FOLK = process.env.FOLK ?? new URL("../../../builder/page/models/folk", import.meta.url).pathname,
  there = existsSync(`${FOLK}/${MOVES}.bones`);
const half = (name: string): Uint16Array => {
  const b = readFileSync(`${FOLK}/${name}`);
  return new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};

test("the pose that the physics throws him from and gets him up into is written out: he stands in it, head up", {
  skip: !there,
}, () => {
  const his = jumper(
      JSON.parse(readFileSync(`${FOLK}/me-jumps-1.json`, "utf8")) as Jumps,
      half("me-jumps-1.bones"),
      half(`${MOVES}.bones`),
    ),
    pieces = placed(),
    walk: Steps = {
      a: [0, 1, 0, 0] as unknown as Steps["a"],
      x: 0,
      b: [0, 1, 0, 0] as unknown as Steps["b"],
      y: 0,
      k: 0,
    };
  piecesOf("Male_Adult", his.stands(walk).cells, { x: 0, y: 0, z: 0, turn: 0, size: 1 }, pieces);
  const of = (l: Limb) => pieces[LIMBS.indexOf(l)];
  for (const l of ["pelvis", "chest", "head", "thigh_l", "thigh_r"] as const)
    assert.ok(new Vector3(0, 1, 0).applyQuaternion(of(l).turn).y > 0.6, l);
  assert.ok(
    of("head").at.y > 1.3 && of("pelvis").at.y > 0.8 && of("calf_l").at.y > 0.3,
    `${of("head").at.y} ${of("pelvis").at.y}`,
  );
});
