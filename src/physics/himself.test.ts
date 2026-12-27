import assert from "node:assert/strict";
import { test } from "node:test";
import { Quaternion, Vector3 } from "three";
import { takesFrom, WIDE } from "../getup/getup.ts";
import { cellsOf, frame, LIMBS, placed, strung } from "./body.ts";
import type { Thrown } from "./fallen.ts";
import { himself } from "./himself.ts";
import type { Physics, Pose } from "./index.ts";

const HIPS = LIMBS.indexOf("pelvis"),
  X = new Vector3(1, 0, 0),
  TALL = frame("Male_Adult").holds[HIPS].y,
  SPOT = { x: 40, y: 12, z: 60, face: 0.7 },
  blow = {} as Thrown;
/** A stiff body on its back that is raised to its feet, from 0 to 1. */
const film = (up: number): Float32Array => {
  const all = placed(),
    out = new Float32Array(WIDE);
  for (const p of all) p.turn.copy(new Quaternion().setFromAxisAngle(X, (-Math.PI / 2) * (1 - up)));
  all[HIPS].at.set(0, 0.12 + (TALL - 0.12) * up, 0);
  strung("Male_Adult", 1, all);
  cellsOf("Male_Adult", all, { x: 0, y: 0, z: 0, turn: 0, size: 1 }, out);
  return out;
};
const takes = takesFrom(
  "Male_Adult",
  { fps: 10, takes: { back: { first: 0, count: 9, lies: 2 } } },
  Float32Array.from(Array.from({ length: 9 }, (_, k) => [...film(Math.max(0, (k - 2) / 6))]).flat()),
);
/** The physics as he sees it: it is told where he begins, and says where he lies. */
const street = () => {
  const told: { at: { x: number; y: number; z: number }; cells: Float32Array }[] = [],
    tells: ((p: Pose) => void)[] = [];
  const world = {
    begin: (at: typeof SPOT, start: { cells: Float32Array }, then: (p: Pose) => void) => {
      told.push({ at, cells: start.cells.slice() });
      tells.push(then);
      return tells.length;
    },
    drop: () => {},
  } as unknown as Physics;
  return {
    his: himself(
      () => world,
      () => takes,
    ),
    told,
    says: (falls: boolean, n = tells.length - 1) => {
      tells[n]({ ...SPOT, falls, size: 1, chest: SPOT.z + 0.2, age: 1, cells: film(0) } as Pose);
    },
  };
};
const way = { level: (_x: number, _y: number, z: number) => z, free: () => true };
test("he gets up over the place where his hips were, and ends with his eyes at the height of his own", () => {
  const { his, says } = street();
  his.begin(SPOT, film(1), blow);
  says(false);
  const { x, y } = his.now()!.hips,
    lasts = his.rises(way);
  his.risen(0);
  assert.ok(lasts > 0.5 && Math.hypot(his.now()!.hips.x - x, his.now()!.hips.y - y) < 0.01);
  his.risen(lasts);
  assert.ok(
    Math.abs(his.now()!.eyes.z - SPOT.z - 1.686) < 0.02 && Math.abs(his.now()!.eyes.nod) < 0.02,
    JSON.stringify(his.now()!.eyes),
  );
});
test("a late word of the physics does not lay him down again while he gets up", () => {
  const { his, says } = street();
  his.begin(SPOT, film(1), blow);
  says(true);
  const lasts = his.rises(way);
  his.risen(lasts);
  const high = his.now()!.eyes.z;
  says(true);
  assert.equal(his.now()!.eyes.z, high);
});
test("hit half way up he falls from how he is then, and not from standing", () => {
  const { his, told, says } = street();
  his.begin(SPOT, film(1), blow);
  says(false);
  his.risen(his.rises(way) * 0.6);
  const is = his.now()!,
    half = is.cells.slice(),
    at = { x: is.x, y: is.y, z: is.z, face: is.face };
  his.begin(is, is.cells, blow);
  assert.deepEqual(told[1], { at, cells: half });
  assert.equal(his.now()!.falls, true);
});
