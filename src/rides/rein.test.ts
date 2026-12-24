import assert from "node:assert/strict";
import { test } from "node:test";
import { type Motion, parked, roll, rows, STEP } from "../player/move.ts";
import { kerbs } from "../roads.ts";
import { rein } from "./rein.ts";

const HALF = 6, near = kerbs([[0, 1, 1, 1, HALF, 0, 1, 0, 0, -400, 0, 400, 0]]), { verge } = rows.horse;
const ride = (y: number, face: number, seconds: number, side = 0) => {
  const m: Motion = parked(face), way: number[] = [];
  let x = 0;
  assert.ok(verge);
  for (let k = 0; k < seconds / STEP; k += 1) { const led = rein(verge, m.face, near(x, y)); roll(rows.horse, m, { ahead: 1, side: side || led.side, go: 1, brake: 0, hurry: false, look: 0 }, { slope: 0, most: led.most }, STEP); x += m.vx * STEP; y += m.vy * STEP; way.push(y); }
  return { x, y, m, way };
};
test("from the pavement the horse steps onto the road by itself and follows it, in either direction and from either side", () => {
  for (const [y, face] of [[HALF + 3, 0], [HALF + 3, Math.PI], [-HALF - 3, 0.3], [-HALF - 4.5, Math.PI - 0.3]]) {
    const { y: to, m, way } = ride(y, face, 14);
    assert.ok(Math.abs(to) < HALF && Math.sign(to) === Math.sign(y), `ends at ${to.toFixed(2)}`);
    assert.ok(Math.abs(Math.sin(m.face)) < 0.12, `faces ${m.face.toFixed(2)}`);
    assert.ok(way.findIndex((v) => Math.abs(v) < HALF) * STEP < 6);
  }
});
test("on the pavement it walks, on the road it may trot", () => {
  assert.ok(verge);
  assert.equal(rein(verge, 0, near(0, HALF + 2)).most, verge.pace);
  assert.equal(rein(verge, 0, near(0, HALF - 1)).most, Infinity);
});
test("whoever crosses the road or leaves it for a park is not turned round", () => {
  assert.ok(ride(-HALF - 3, Math.PI / 2, 14).y > HALF + 5);
  assert.ok(ride(HALF - 1, Math.PI / 2, 12).y > HALF + 8);
});
test("the reins win: whoever steers stays on the pavement if he likes", () => {
  assert.ok(ride(HALF + 3, 0, 3, -0.4).y > HALF + 3);
});
test("in the middle of the road, in a park and in the city of tomorrow it is left alone", () => {
  assert.ok(verge);
  for (const kerb of [near(0, 0), near(0, HALF + 9), null]) assert.deepEqual(rein(verge, 0.4, kerb), { most: Infinity, side: 0 });
});
