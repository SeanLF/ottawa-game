import assert from "node:assert/strict";
import { test } from "node:test";
import { glide } from "../../../play/player/glide.ts";
import { HILL, hillAt, wallsOf } from "./slide-hill.ts";

const ground = (x: number): number => 46 - 0.05 * x,
  made = hillAt({ x: 0, y: 0, turn: 0 }, ground);
assert.ok(made);
const hill = made;
test("whoever steps over the edge comes down fast, but not too fast, and stops before the end", () => {
  for (const mid of HILL.lanes) {
    let u = 0.8,
      v = 0,
      most = 0,
      t = 0;
    for (; t < 30; t += 1 / 60) {
      const ice = hill.ice(u, mid);
      assert.ok(ice, `no ice at ${u}`);
      v = glide(v, ice, 1 / 60);
      most = Math.max(most, v);
      u += v / 60;
      if (t > 1 && v === 0) break;
    }
    assert.ok(most > 7.5 && most < 12, `${most} m/s`);
    assert.ok(u > 22 && u < HILL.end - 2, `stops at ${u}`);
    assert.ok(t > 4 && t < 9, `${t} s`);
  }
});
test("the steps lead from the meadow to the top without a jump", () => {
  let was = hill.top(14, HILL.steps.mid) ?? 0;
  assert.ok(was - ground(14) < 0.1);
  for (let u = 14; u > -1.5; u -= 0.1) {
    const z = hill.top(u, HILL.steps.mid) ?? 0;
    assert.ok(Math.abs(z - was) < 0.12, `at ${u}`);
    was = z;
  }
  assert.ok(Math.abs(was - hill.peak) < 1e-6);
  for (let v = HILL.steps.mid; v < HILL.lanes[3]; v += 0.1) {
    const z = hill.top(-1.2, v) ?? 0;
    assert.ok(Math.abs(z - was) < 0.05);
  }
});
test("all along its border the snow meets the ground", () => {
  for (const site of [
    { x: 0, y: 0, turn: 0 },
    { x: -862, y: 1480.5, turn: 0.3 },
  ]) {
    const one = hillAt(site, ground),
      {
        back,
        end,
        edge,
        sides: [right, left],
      } = HILL;
    assert.ok(one);
    for (let u = back - edge; u <= end + edge; u += 0.5)
      for (const v of [right - edge, left + edge]) {
        const [x, y] = one.out(u, v),
          z = one.top(x, y);
        assert.ok(z !== null && Math.abs(z - ground(x)) < 0.06, `${u}, ${v}: ${z}`);
      }
  }
});
test("where the snow is high there is a wall, and the way in and the run out are open", () => {
  const walls = wallsOf(hill, ground);
  for (let k = 0; k < walls.length; k += 8) assert.ok(Math.max(walls[k], walls[k + 2]) < 16, "a wall in the run out");
  assert.ok(walls.length >= 8 * 12);
  assert.equal(hill.top(HILL.end + 2, 0), null);
});
