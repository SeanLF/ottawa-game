import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { DataUtils, Matrix4, Vector3 } from "three";
import { carriage, type Sheet } from "../games/zombies/carriage.ts";
import { MOVES } from "../player/gait.ts";
import { fitting, frame } from "./fit.ts";
import { handsOf, rewrite, shiftOf } from "./fitted.ts";

const FOLK = new URL("../../../../grow/page/models/folk/", import.meta.url),
  here = existsSync(new URL(`${MOVES}.bones`, FOLK)),
  armed = here && existsSync(new URL("me-guns-4-long.json", FOLK)),
  WIDE = frame.bones.length * 12,
  FEET = 0.02,
  HANDS = 0.03,
  LIMBS = 0.03;
const halves = (name: string): Uint16Array => {
    const b = readFileSync(new URL(name, FOLK));
    return new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  },
  floats = (list: Uint16Array): Float32Array => Float32Array.from(list, DataUtils.fromHalfFloat),
  json = <T>(name: string): T => JSON.parse(readFileSync(new URL(name, FOLK), "utf8")) as T;
const at = (n: string): number => frame.bones.indexOf(n),
  point = (p: readonly number[]): Vector3 => new Vector3(p[0], p[1], p[2]),
  cell = (c: ArrayLike<number>, k: number): Matrix4 =>
    new Matrix4().set(
      ...(Array.from({ length: 12 }, (_, q) => c[k * 12 + q]) as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ]),
      0,
      0,
      0,
      1,
    );
const fit = fitting(frame),
  hers = new Float32Array(WIDE),
  LIMB = [
    ["thigh_", "calf_"],
    ["calf_", "foot_"],
    ["upperarm_", "lowerarm_"],
    ["lowerarm_", "hand_"],
  ] as const;
/** The worst of one row: feet and hands in metres, limbs as a share. */
const worst = (his: ArrayLike<number>, holds: boolean): { feet: number; hands: number; limbs: number } => {
  fit(his, hers, holds);
  const out = { feet: 0, hands: 0, limbs: 0 },
    joint = (n: string): Vector3 => point(frame.hers.rest[at(n)]).applyMatrix4(cell(hers, at(n)));
  assert.ok(hers.every(Number.isFinite));
  (["l", "r"] as const).forEach((s, k) => {
    const foot = at(`foot_${s}`),
      hand = at(`hand_${s}`),
      sole = (side: typeof frame.his): Vector3 => point(side.rest[foot]).setY(0);
    out.feet = Math.max(
      out.feet,
      sole(frame.his)
        .applyMatrix4(cell(his, foot))
        .distanceTo(sole(frame.hers).applyMatrix4(cell(hers, foot))),
    );
    out.hands = Math.max(
      out.hands,
      point(frame.his.palm[k])
        .applyMatrix4(cell(his, hand))
        .distanceTo(point(frame.hers.palm[k]).applyMatrix4(cell(hers, hand))),
    );
    for (const [a, b] of LIMB)
      out.limbs = Math.max(
        out.limbs,
        Math.abs(
          joint(a + s).distanceTo(joint(b + s)) /
            point(frame.hers.rest[at(a + s)]).distanceTo(point(frame.hers.rest[at(b + s)])) -
            1,
        ),
      );
  });
  return out;
};
const TABLES = {
  [`${MOVES}.bones`]: false,
  "me-monowheel.bones": false,
  "me-skate.bones": false,
  "seat-1.pose": true,
  "driver-1-Male_Adult.pose": true,
  "me-horse.bones": true,
  "me-motorcycle-1.bones": true,
  "me-scooter.bones": true,
  "me-ski.bones": true,
  "me-sled.bones": true,
  "me-snowmobile.bones": true,
  "me-sits-2.bones": true,
  "me-fly-1.bones": true,
};
test("walking, riding, driving and flying her feet are where his are, her hands on what he holds, and no limb is longer", {
  skip: !here,
}, () => {
  for (const [file, holds] of Object.entries(TABLES)) {
    const all = floats(halves(file));
    for (let row = 0; row < all.length / WIDE; row += 1) {
      const { feet, hands, limbs } = worst(all.subarray(row * WIDE, (row + 1) * WIDE), holds),
        says = `${file} ${row}`;
      assert.ok(feet < FEET, `${says}: a foot is ${feet} m off`);
      assert.ok(limbs < LIMBS, `${says}: a limb is ${limbs} longer`);
      if (holds) assert.ok(hands < HANDS, `${says}: a hand is ${hands} m off`);
    }
  }
});
test("both her hands are on the gun, at her side, half way up and raised, whether she looks up, down or aside", {
  skip: !armed,
}, () => {
  const walks = halves(`${MOVES}.bones`),
    { acts } = json<{ acts: { stand: [number, number, number, number]; walk: [number, number, number, number] } }>(
      `${MOVES}.json`,
    );
  for (const holds of ["short", "long"]) {
    const his = carriage(json<Sheet>(`me-guns-4-${holds}.json`), halves(`me-guns-4-${holds}.bones`), walks),
      row = new Uint16Array(WIDE);
    for (const act of [acts.stand, acts.walk])
      for (const out of [0.5, 1])
        for (const aim of [0, 1])
          for (const tilt of [-0.6, 0, 0.6])
            for (const aside of [-0.8, 0, 0.8])
              for (let x = 0; x < act[1]; x += 6) {
                his.pose({
                  out,
                  aim,
                  load: 0,
                  loads: 0,
                  stand: act === acts.stand ? 1 : 0,
                  shots: [],
                  t: 0,
                  aside,
                  tilt,
                  pump: 0,
                  lift: 0,
                  sways: 1,
                  walk: { a: act, x, b: act, y: x, k: 0 },
                });
                his.cells(row);
                const { feet, hands } = worst(floats(row), true);
                assert.ok(
                  feet < FEET && hands < HANDS,
                  `${holds} out ${out} aim ${aim} tilt ${tilt} aside ${aside}: foot ${feet}, hand ${hands}`,
                );
              }
  }
});
test("her hands are on a bat or a sword through every swing, seen from outside and with her own eyes", {
  skip: !here,
}, () => {
  const { upper, hips, acts } = json<{
      upper: number[];
      hips: number[];
      acts: Record<string, [number, number, number]>;
    }>("me-swings-2.json"),
    swings = floats(halves("me-swings-2.bones")),
    walk = floats(halves(`${MOVES}.bones`)),
    rests = Float32Array.from({ length: WIDE }, (_, k) =>
      k % 4 === 3
        ? hips[((k % 12) - 3) / 4] - frame.his.rest[0][((k % 12) - 3) / 4]
        : Number(k % 4 === Math.floor((k % 12) / 4)),
    );
  for (const [name, [first, count]] of Object.entries(acts))
    for (const legs of [walk, rests])
      for (let r = first; r < first + count; r += 1) {
        const row = legs.slice(0, WIDE);
        upper.forEach((bone, b) => {
          for (let q = 0; q < 12; q += 1)
            row[bone * 12 + q] = swings[(r * upper.length + b) * 12 + q] + (q % 4 === 3 ? hips[(q - 3) / 4] : 0);
        });
        const { feet, hands } = worst(row, true);
        assert.ok(feet < FEET && hands < HANDS, `${name} ${r}: foot ${feet}, hand ${hands}`);
      }
});
test("a boot, a helmet and her eyes sit on her when they are given for his resting body", () => {
  for (const n of ["foot_l", "hand_r", "head"])
    assert.ok(
      point(frame.his.rest[at(n)])
        .applyMatrix4(shiftOf(at(n)))
        .distanceTo(point(frame.hers.rest[at(n)])) < 1e-6,
      n,
    );
  assert.ok(
    point(frame.his.eye)
      .applyMatrix4(shiftOf(at("head")))
      .distanceTo(point(frame.hers.eye)) < 0.015,
  );
  const palms = handsOf([frame.his.palm[0], [0, 1, 0], [0, 0, 1], frame.his.palm[1], [0, 1, 0], [0, 0, 1]].map(point));
  assert.ok(
    palms[0].distanceTo(point(frame.hers.palm[0])) < 0.015 && palms[3].distanceTo(point(frame.hers.palm[1])) < 0.015,
  );
  assert.ok(Math.abs(palms[1].length() - 1) < 1e-6);
});
test("only the rows that are asked for are written", { skip: !here }, () => {
  const all = halves("seat-1.pose"),
    into = new Uint16Array(all.length);
  rewrite(all, into, 2, 1, true);
  assert.ok(into.subarray(0, 2 * WIDE).every((v) => v === 0) && into.subarray(3 * WIDE).every((v) => v === 0));
  assert.ok(into.subarray(2 * WIDE, 3 * WIDE).some((v) => v !== 0));
});
