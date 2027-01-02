import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { DataUtils, Matrix4, Vector3 } from "three";
import { astride, type Frame } from "./mounted-swing.ts";

const FOLK = new URL("../../../builder/page/models/folk/", import.meta.url),
  here = existsSync(new URL("me-swings-2.json", FOLK)),
  DEG = Math.PI / 180;
const json = <T>(name: string): T => JSON.parse(readFileSync(new URL(name, FOLK), "utf8")) as T,
  floats = (name: string): Float32Array => {
    const b = readFileSync(new URL(name, FOLK));
    return Float32Array.from(
      new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)),
      DataUtils.fromHalfFloat,
    );
  };
const RIDES = {
  bike: ["seat-1.pose", 5],
  horse: ["me-horse.bones", 60],
  motorcycle: ["me-motorcycle-1.bones", 3],
  skis: ["me-ski.bones", 40],
  box: ["driver-1-Male_Adult.pose", 2],
} as const;
const of = (c: ArrayLike<number>, o: number): Matrix4 =>
  new Matrix4().set(
    c[o],
    c[o + 1],
    c[o + 2],
    c[o + 3],
    c[o + 4],
    c[o + 5],
    c[o + 6],
    c[o + 7],
    c[o + 8],
    c[o + 9],
    c[o + 10],
    c[o + 11],
    0,
    0,
    0,
    1,
  );
test("on a ride his left hand stays, his chest follows his eyes and his right arm swings whole", {
  skip: !here,
}, () => {
  const frame = json<Frame>("me-jumps-1.json"),
    table = json<{ upper: number[]; acts: Record<string, [number, number, number]> }>("me-swings-2.json"),
    own = floats("me-swings-2.bones"),
    wide = table.upper.length * 12,
    swings = astride(frame),
    moved = new Matrix4(),
    bone = (n: string): number => frame.bones.indexOf(n),
    rest = (n: string): Vector3 => new Vector3().fromArray(frame.rest, bone(n) * 3),
    long = rest("upperarm_r").distanceTo(rest("lowerarm_r")) + rest("lowerarm_r").distanceTo(rest("hand_r"));
  for (const [ride, [file, row]] of Object.entries(RIDES)) {
    const all = floats(file).slice(row * 300, (row + 1) * 300);
    for (const act of ["ready-one", "forehand-one", "backhand-one"])
      for (const f of [0, 9, 18]) {
        const turned: number[] = [];
        for (const side of [-90, 0, 90]) {
          const cells = Float32Array.from(all),
            at = (n: string, from: Float32Array): Vector3 => rest(n).applyMatrix4(of(from, bone(n) * 12)),
            ahead = new Vector3(0, 0, 1).transformDirection(of(all, bone("spine_05") * 12)),
            a = Math.atan2(ahead.x, ahead.z) + side * DEG;
          swings(
            cells,
            (b, into) => into.copy(of(own, (table.acts[act][0] + f) * wide + table.upper.indexOf(b) * 12)),
            new Vector3(Math.sin(a), 0, Math.cos(a)),
            moved,
          );
          assert.ok(
            at("hand_l", cells).distanceTo(at("hand_l", all)) < 0.12,
            `${ride} ${act} ${f} ${side}: ${at("hand_l", cells).distanceTo(at("hand_l", all)).toFixed(3)}`,
          );
          assert.ok(
            Math.abs(
              at("upperarm_r", cells).distanceTo(at("lowerarm_r", cells)) +
                at("lowerarm_r", cells).distanceTo(at("hand_r", cells)) -
                long,
            ) < 0.02,
            `${ride} ${act}`,
          );
          assert.ok(at("foot_l", cells).distanceTo(at("foot_l", all)) < 1e-6);
          const chest = new Vector3(0, 0, 1).transformDirection(of(cells, bone("spine_05") * 12));
          turned.push(
            Math.atan2(
              Math.sin(Math.atan2(chest.x, chest.z) - a + side * DEG),
              Math.cos(Math.atan2(chest.x, chest.z) - a + side * DEG),
            ),
          );
        }
        assert.ok(
          turned[0] <= turned[1] && turned[1] <= turned[2] && turned[2] - turned[0] > 1,
          `${ride} ${act}: ${turned.map((v) => v.toFixed(2))}`,
        );
      }
  }
});
