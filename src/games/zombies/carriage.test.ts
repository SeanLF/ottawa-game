import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { DataUtils, Matrix4, Vector3 } from "three";
import { type Act, carriage, type Now, type Sheet } from "./carriage.ts";

const FOLK = new URL("../../../../../grow/page/models/folk/", import.meta.url), here = existsSync(new URL("me-guns-2-long.json", FOLK)), half = (name: string): Uint16Array => { const b = readFileSync(new URL(name, FOLK)); return new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const WALK: Act = [0, 26, 24, 1.402], STAND: Act = [49, 142, 8, 0], DEG = Math.PI / 180;
const made = (holds = "short") => { const sheet = JSON.parse(readFileSync(new URL(`me-guns-2-${holds}.json`, FOLK), "utf8")) as Sheet, own = carriage(sheet, half(`me-guns-2-${holds}.bones`), half("me.bones")), gun = new Matrix4(), at = (name: string): Vector3 => own.at[sheet.bones.indexOf(name)].clone(); return { own, at, way: (): Vector3 => new Vector3(0, 0, 1).transformDirection(own.gun(gun)), grip: (): Vector3 => new Vector3().setFromMatrixPosition(own.gun(gun)) }; };
const still = (more: Partial<Now> = {}): Now => ({ out: 1, aim: 0, load: 0, stand: 1, loads: 0, shots: [], t: 0, aside: 0, tilt: 0, sways: 1, pump: 0, walk: { a: STAND, x: 0, b: STAND, y: 0, k: 0 }, ...more }), going = (x: number) => ({ a: WALK, x, b: WALK, y: x, k: 0 });
test("raised, the gun points where he looks, standing or walking, up, down and aside", { skip: !here }, () => {
  for (const { own, way } of [made(), made("long")]) for (const stand of [0, 1]) for (const tilt of [-40, 0, 35]) for (const aside of stand ? [0] : [-70, 0, 70]) for (let x = 0; x < 26; x += 5) {
    own.pose(still({ aim: 1, stand, tilt: tilt * DEG, aside: aside * DEG, walk: going(x), t: x / 7 }));
    const goal = new Vector3(Math.sin(aside * DEG) * Math.cos(tilt * DEG), Math.sin(tilt * DEG), Math.cos(aside * DEG) * Math.cos(tilt * DEG));
    assert.ok(way().angleTo(goal) < 4 * DEG, `${stand} ${tilt} ${aside} ${x}: ${(way().angleTo(goal) / DEG).toFixed(1)}`);
  }
});
test("carried low, the muzzle points at the ground ahead of his feet", { skip: !here }, () => {
  for (const { own, way } of [made(), made("long")]) for (let x = 0; x < 26; x += 3) { own.pose(still({ stand: 0, walk: going(x) })); assert.ok(way().y < -0.25, `${x} ${way().y.toFixed(2)}`); }
});
test("both hands are on the gun, except while he draws and loads it", { skip: !here }, () => {
  const { own, at, grip } = made(), far = (): number => at("hand_l").distanceTo(grip());
  for (const now of [still(), still({ aim: 1 }), still({ aim: 0.5, tilt: 0.6 }), still({ aim: 1, stand: 0, aside: 1, walk: going(9) })]) { own.pose(now); assert.ok(far() < 0.17, far().toFixed(3)); }
  own.pose(still({ aim: 1, load: 1, loads: 0.25 }));
  assert.ok(far() > 0.35, far().toFixed(3));
});
test("his arms keep their length and his feet stay on the ground", { skip: !here }, () => {
  const { own, at } = made(), long = (a: string, b: string): number => at(a).distanceTo(at(b));
  own.pose(still({ out: 0 }));
  const arm = ["l", "r"].map((s) => long(`upperarm_${s}`, `lowerarm_${s}`) + long(`lowerarm_${s}`, `hand_${s}`));
  for (const now of [still({ aim: 1, tilt: 0.7 }), still({ aim: 1, load: 1, loads: 0.4 }), still({ out: 0.5 }), still({ aim: 1, shots: [{ at: -0.1, much: 1.4 }] })]) {
    own.pose(now);
    ["l", "r"].forEach((s, k) => { assert.ok(Math.abs(long(`upperarm_${s}`, `lowerarm_${s}`) + long(`lowerarm_${s}`, `hand_${s}`) - arm[k]) < 1e-3); assert.ok(Math.abs(at(`foot_${s}`).y - 0.1) < 0.045, at(`foot_${s}`).y.toFixed(3)); });
  }
});
test("without a gun he is the man who walks there anyway", { skip: !here }, () => {
  const { own } = made(), cells = new Uint16Array(300), walks = half("me.bones");
  own.pose(still({ out: 0, stand: 0, walk: going(7) }));
  own.cells(cells);
  const from = Array.from(walks.subarray(7 * 300, 8 * 300)), real = DataUtils.fromHalfFloat;
  from.forEach((v, k) => { assert.ok(Math.abs(real(v) - real(cells[k])) < 0.02, `${Math.floor(k / 12)} ${k % 12}: ${real(v).toFixed(3)} ${real(cells[k]).toFixed(3)}`); });
});
