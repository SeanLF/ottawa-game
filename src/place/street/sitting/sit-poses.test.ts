import assert from "node:assert/strict";
import test from "node:test";
import { eased } from "../../../base/core/easing.ts";
import { type Aboard, type Seat, taps } from "./seat-registry.ts";
import { alights, HEIGHTS, idles, leaves, meant, onWay, ROWS } from "./sit-poses.ts";

const me = { x: 0, y: 0, z: 70, look: 0 },
  seat = (x: number, y: number, z = 70.45, face = 0): Seat => ({ x, y, z, face });
test("he means the seat before him, not one behind his back or out of reach", () => {
  assert.equal(meant(me, [seat(-0.9, 0), seat(0.9, 0)], [])?.x, 0.9);
  assert.equal(meant(me, [seat(3, 0)], []), null);
  assert.equal(meant(me, [seat(-0.9, 0)], [])?.x, -0.9);
});
test("nobody sits on somebody's lap, on a table or on the floor below", () => {
  assert.equal(meant(me, [seat(0.9, 0)], [{ x: 1.1, y: 0.1 }]), null);
  assert.equal(meant(me, [seat(0.9, 0, 71.1), seat(0.9, 0, 66), seat(0.9, 0, 70.05)], []), null);
});
test("he gets up before the seat, beside it when a table stands there, else where he came from", () => {
  const from = { x: 5, y: 5 },
    s = seat(0, 0);
  assert.deepEqual(
    leaves(s, from, () => true),
    [0.62, 0],
  );
  const [x, y] = leaves(s, from, (a, b) => Math.abs(b) > 0.5 && Math.abs(a) < 0.4);
  assert.ok(Math.abs(y) > 0.5 && Math.abs(x) < 0.4);
  assert.deepEqual(
    leaves(s, from, () => false),
    [5, 5],
  );
});
test("he always sits in rows that exist, near the height of the seat, and never jumps from one to the next", () => {
  for (const high of [0.2, 0.36, 0.45, 0.55, 0.9]) {
    const first = 1 + 4 * HEIGHTS.reduce((a, h, k) => (Math.abs(h - high) < Math.abs(HEIGHTS[a] - high) ? k : a), 0),
      at = (t: number) => {
        const own = new Array<number>(ROWS).fill(0),
          [a, b, k] = idles(high, t);
        own[a] += 1 - k;
        own[b] += k;
        return own;
      };
    let last = at(0);
    for (let t = 0; t < 240; t += 0.05) {
      const [a, b, k] = idles(high, t);
      assert.ok(k >= 0 && k <= 1 && [a, b].every((r) => r >= first && r < first + 4));
      const now = at(t),
        step = Math.max(...now.map((v, i) => Math.abs(v - last[i])));
      assert.ok(step < 0.06, `${step} at ${t}`);
      last = now;
    }
  }
});
test("down and up begin and end softly", () => {
  assert.deepEqual([eased(-1), eased(0), eased(0.5), eased(1), eased(2)], [0, 0, 0.5, 1, 1]);
});

test("the hand button does what the notice says", () => {
  assert.equal(taps({ now: true, seated: false })[0], "sit");
  assert.equal(taps({ now: false, seated: true })[0], "sit");
  const usual = taps({ now: false, seated: false });
  assert.ok(usual.indexOf("use") < usual.indexOf("sit") && usual.indexOf("lace") < usual.indexOf("sit"));
  assert.deepEqual([...taps({ now: true, seated: false })].sort(), [...usual].sort());
});

const car: Aboard = {
    goes: () => {},
    gone: false,
    says: "Ride along",
    stands: false,
    step: { x: 0.2, y: -0.8 },
    mid: { x: 0, y: -0.8 },
    side: -1,
    floor: 70.8,
    road: 70,
    dx: 0,
    dy: 1,
    v: 0,
  },
  place: Seat = { x: 0.74, y: 0, z: 71.25, face: 0, on: car };
test("a seat on a car is offered from the street beside its step, not from a roof or from afar", () => {
  assert.equal(meant({ x: 1.5, y: -0.8, z: 70.1, look: Math.PI }, [place], []), place);
  assert.equal(meant({ x: 1.5, y: -0.8, z: 73, look: Math.PI }, [place], []), null);
  assert.equal(meant({ x: 7, y: -0.8, z: 70, look: 0 }, [seat(6.4, -0.8), place], []), place);
});
test("he goes on foot to the step, then to his seat, without a jump, and the same way back", () => {
  const from = { x: 1.5, y: -0.8 },
    way = { x: 0, y: 0, foot: 0, there: 0 };
  let was = { ...from };
  for (let t = 0; t <= 1; t += 0.01) {
    onWay(t, from, place, way);
    assert.ok(Math.hypot(way.x - was.x, way.y - was.y) < 0.05);
    assert.ok(way.there === 0 || way.foot === 1);
    was = { x: way.x, y: way.y };
  }
  assert.ok(Math.hypot(was.x - place.x, was.y - place.y) < 0.01);
});
test("he gets off clear of the car, on its right, on the other side when that is blocked, and farther on while it drives", () => {
  assert.deepEqual(
    alights(car, () => true),
    [1.8, -0.8],
  );
  assert.deepEqual(
    alights(car, (x) => x < 0),
    [-1.8, -0.8],
  );
  assert.ok(alights({ ...car, v: 5 }, () => false)[1] > 1);
});
