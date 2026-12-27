import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { DataUtils, Matrix4, Vector3 } from "three";
import { carriage, type Sheet } from "../games/zombies/carriage.ts";
import type { Pane } from "../harm/harm.ts";
import { beside, lowered, mirrored, shoulderAt } from "./window.ts";

const pane = (x: [number, number], y: [number, number], z: [number, number]): Pane => ({
  low: [x[0], y[0], z[0]],
  high: [x[1], y[1], z[1]],
});
/** Measured in the models: the windshield, the windows of the left side, and one on the right. */
const SEDAN = [
  pane([-0.7, 0.7], [1, 1.4], [0.6, 1.3]),
  pane([-0.82, -0.71], [1.01, 1.43], [-0.12, 0.78]),
  pane([0.7, 0.84], [1.03, 1.44], [-0.67, -0.2]),
  pane([0.71, 0.82], [1.01, 1.43], [-0.12, 0.78]),
  pane([0.73, 0.78], [0.96, 1.12], [1, 1.21]),
];
const BUS = [
  pane([0.03, 0.98], [1.76, 2.5], [2.71, 2.78]),
  pane([1.16, 1.18], [1.82, 2.52], [1.12, 1.69]),
  pane([1.16, 1.19], [1.83, 2.49], [1.95, 2.45]),
];
test("he sits beside the front window on the left, not the windshield or a small corner pane", () => {
  assert.equal(beside(SEDAN), 3);
  assert.equal(beside(BUS), 2);
  assert.equal(beside([SEDAN[0], SEDAN[1]]), -1);
});
test("his shoulder stays inside until he aims, and an arm along the car clears its side", () => {
  const glass = SEDAN[3],
    edge = glass.high[0];
  assert.ok(shoulderAt(glass, 0, 0)[0] < edge - 0.2);
  assert.ok(shoulderAt(glass, 1, 0)[0] > edge + 0.1 && shoulderAt(glass, 1, Math.PI / 2)[0] < edge);
  assert.ok(shoulderAt(glass, 1, 0)[1] > glass.low[1] && shoulderAt(glass, 1, 0)[1] < glass.high[1]);
});
test("a window that is down keeps the dents and is made once", () => {
  const open = lowered(),
    first = open(undefined, 3);
  assert.equal(first.open, 8);
  assert.equal(open(undefined, 3), first);
  const hurt = { ...first, open: undefined, panes: 2 };
  assert.equal(open(hurt, 3).panes, 2);
  assert.notEqual(open(hurt, 3), first);
});
const FOLK = new URL("../../../../grow/page/models/folk/", import.meta.url),
  here = existsSync(new URL("me-guns-4-short.json", FOLK)),
  half = (name: string): Uint16Array => {
    const b = readFileSync(new URL(name, FOLK));
    return new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  };
test("out of the window the gun points where he looks, and his hand is outside, over the sill", { skip: !here }, () => {
  const glass = SEDAN[3],
    sit = Float32Array.from(half("driver-1-Male_Adult.pose").subarray(300, 600), DataUtils.fromHalfFloat),
    DEG = Math.PI / 180,
    car = new Matrix4().makeRotationY(1.1).setPosition(40, 2, -7);
  for (const holds of ["short", "long"]) {
    const sheet = JSON.parse(readFileSync(new URL(`me-guns-4-${holds}.json`, FOLK), "utf8")) as Sheet,
      own = carriage(sheet, half(`me-guns-4-${holds}.bones`), half("me.bones")),
      bone = (n: string): Vector3 => own.at[sheet.bones.indexOf(n)].clone();
    for (const side of [-8, 20, 60, 90, 120, 142])
      for (const up of [-15, 0, 15]) {
        const a = side * DEG,
          look = new Vector3(
            Math.sin(a) * Math.cos(up * DEG),
            Math.sin(up * DEG),
            Math.cos(a) * Math.cos(up * DEG),
          ).transformDirection(car),
          whole = new Matrix4().copy(car).multiply(new Matrix4().makeScale(-1, 1, 1)),
          aims = (): void => {
            own.astride(Float32Array.from(sit), look.clone().transformDirection(whole.clone().invert()), {
              out: 1,
              aim: 1,
              load: 0,
              loads: 0,
              shots: [],
              t: 0,
            });
          };
        aims();
        mirrored(whole, car, bone("upperarm_r"), shoulderAt(glass, 1, a));
        aims();
        const gun = whole.clone().multiply(own.gun(new Matrix4())),
          way = new Vector3(0, 0, 1).transformDirection(gun),
          hand = bone("hand_r").applyMatrix4(whole).applyMatrix4(car.clone().invert()),
          says = `${holds} ${side} ${up}: ${(way.angleTo(look) / DEG).toFixed(1)} ${hand.toArray().map((v) => v.toFixed(2))}`;
        assert.ok(way.angleTo(look) < 3 * DEG, says);
        assert.ok(hand.x > glass.high[0] - 0.02 && hand.y > glass.low[1] - 0.05, says);
      }
  }
});
