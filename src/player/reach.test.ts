import assert from "node:assert/strict";
import { test } from "node:test";
import { flanks, reach, swings } from "./reach.ts";
import { pool } from "./wet.ts";
import { endsOf, railsOf } from "./rails.ts";

const flat = () => 0;
test("the camera goes all the way back in the open and stops before a wall behind you", () => {
  assert.equal(reach(0, 0, 1.7, -4, 0, 0.5, [], flat), 1);
  const k = reach(0, 0, 1.7, -4, 0, 0.5, [-2, -5, -2, 5], flat);
  assert.ok(4 * k < 2 - 0.27 && 4 * k > 1.5, `${(4 * k).toFixed(2)} m`);
});
test("a wall met at a slant keeps the same distance, a wall beside or in front does not count", () => {
  const k = reach(0, 0, 1.7, -4, 0, 0, [-4, -2, 0, 2], flat),
    x = -4 * k,
    off = Math.abs(x + 2) / Math.SQRT2;
  assert.ok(off > 0.27, `${off.toFixed(2)} m`);
  assert.equal(reach(0, 0, 1.7, -4, 0, 0, [1, -5, 1, 5, -3, 1, -1, 1], flat), 1);
});
test("the camera stays above a hill behind you and does not leave through the ground when you look up", () => {
  assert.ok(reach(0, 0, 1.7, -4, 0, 0, [], (x) => (x < -2 ? 3 : 0)) <= 0.5);
  assert.ok(reach(0, 0, 1.7, -1, 0, -4, [], flat) < 0.4);
});
test("water is known inside its triangles only, at its own height", () => {
  const rest = [0, 1, 2.1, 9, 9, 1.4],
    wet = pool(
      [
        [896.12, 0, 61.8],
        [908.91, -8.04, 61.8],
        [910.77, 0, 61.8],
        [0, 0, 5],
        [20, 0, 5],
        [20, 20, 7],
        [0, 20, 7],
      ].flatMap((p) => [...p, ...rest]),
      [0, 1, 2, 3, 4, 5, 3, 5, 6],
    );
  assert.equal(wet(906, -2)?.toFixed(1), "61.8");
  assert.equal(wet(10, 0.001)?.toFixed(1), "5.0");
  assert.equal(wet(10, 10)?.toFixed(1), "6.0");
  assert.equal(wet(21, 10), null);
  assert.equal(pool([], [])(0, 0), null);
});
test("a bridge has solid sides over the water, none at its ends and none where a road goes through", () => {
  const ring: [number, number, number, number][] = [
      [0, 0, 10, 10],
      [10, 0, 10, 5],
      [40, 0, 10, 5],
      [50, 0, 10, 10],
      [50, 8, 10, 10],
      [40, 8, 10, 5],
      [10, 8, 10, 5],
      [0, 8, 10, 10],
      [0, 0, 10, 10],
    ],
    rails = (roads: { line: [number, number, number][] }[]) =>
      railsOf([{ rings: [ring], truss: [], roads: roads as never }]).length / 8;
  assert.equal(rails([]), 6);
  assert.equal(
    rails([
      {
        line: [
          [-10, 4, 10],
          [60, 4, 10],
        ],
      },
    ]),
    6,
  );
  assert.equal(
    rails([
      {
        line: [
          [25, -9, 10],
          [25, 20, 10],
        ],
      },
    ]),
    4,
  );
});
test("the wall under the end of a bridge stops whoever walks below, and ends under the road", () => {
  const ring: [number, number, number, number][] = [
      [0, 0, 10, 10],
      [10, 0, 10, 4],
      [40, 0, 10, 4],
      [50, 0, 10, 10],
      [50, 8, 10, 10],
      [40, 8, 10, 4],
      [10, 8, 10, 4],
      [0, 8, 10, 10],
      [0, 0, 10, 10],
    ],
    walls = endsOf([{ rings: [ring] }]);
  assert.ok(walls.length >= 16);
  for (let k = 0; k < walls.length; k += 8) assert.ok(walls[k + 6] >= 4 && walls[k + 6] + walls[k + 5] < 9);
  assert.equal(
    endsOf([{ rings: [ring.map(([x, y, z]): [number, number, number, number] => [x, y, z, z - 1])] }]).length,
    0,
  );
});
test("a trunk behind the rider shortens the arm, one beside or in front of it does not", () => {
  const flat = () => -100,
    back = (posts: { x: number; y: number; r: number }[]) => reach(0, 0, 1.7, -4, 0, 1, [], flat, posts) * 4;
  assert.ok(Math.abs(back([{ x: -2, y: 0, r: 0.3 }]) - 1.42) < 0.01);
  assert.equal(back([{ x: -2, y: 1, r: 0.3 }]), 4);
  assert.equal(back([{ x: 2, y: 0, r: 0.3 }]), 4);
  assert.ok(
    back([
      { x: -2, y: 0, r: 0.3 },
      { x: -1, y: 0.1, r: 0.2 },
    ]) < 0.7,
  );
  assert.equal(back([{ x: 0.1, y: 0, r: 0.5 }]), 4);
});
test("the camera stays under a ceiling, and one behind the walker does not hold it", () => {
  assert.ok(reach(0, 0, 1.7, -4, 0, 2, [], flat, [], () => 3) * 2 + 1.7 < 3);
  assert.equal(
    reach(0, 0, 1.7, -4, 0, 0.5, [], flat, [], (x) => (x > 1 ? 1 : null)),
    1,
  );
});

const against =
  (wall: number) =>
  (look: number): number => {
    const k = Math.cos(look);
    return k > 0 ? Math.min(3.4, wall / k) : 3.4;
  };
test("on a seat the camera stays behind him while there is room", () => {
  assert.equal(swings(0, 0, against(2)), 0);
  assert.equal(
    swings(1, 0, () => 3.4),
    0,
  );
});
test("with a wall right behind the seat the camera goes beside him, to the side that it is on", () => {
  const left = swings(0, 0.3, against(0.2)),
    right = swings(0, -0.3, against(0.2));
  assert.ok(left > 1 && left < 2, `${left.toFixed(2)}`);
  assert.ok(Math.abs(left + right) < 1e-9);
  assert.ok(against(0.2)(left) >= 2.2);
});
test("he looks round and the camera does not jump from side to side", () => {
  let now = swings(-1.2, 0, against(0.2)),
    worst = 0;
  for (let look = -1.2; look < 1.2; look += 0.02) {
    const next = swings(look, now, against(0.2));
    worst = Math.max(worst, Math.abs(Math.atan2(Math.sin(next - now), Math.cos(next - now))));
    now = next;
  }
  assert.ok(worst < 0.7, `${worst.toFixed(2)}`);
});
test("in a corner with little room the camera takes the widest way", () => {
  const free = (look: number): number =>
    Math.abs(Math.atan2(Math.sin(look - 2), Math.cos(look - 2))) < 0.2 ? 1.1 : 0.2;
  assert.ok(Math.abs(swings(0, 0, free) - 2) < 0.25);
});
test("the camera comes closer before a tram that follows, and stays out of it", () => {
  const tram = { x: -9, y: 0, dx: 1, dy: 0, front: 5, rear: -5, wide: 2.4, z: 0, tall: 3.4 },
    arm = (sides: number[], up = 0.5) =>
      reach(
        0,
        0,
        2.6,
        -7.6,
        0,
        up,
        [],
        () => -100,
        [],
        () => null,
        sides,
      ) * 7.6;
  assert.equal(arm([]), 7.6);
  assert.ok(arm(flanks([tram], 0, 0, 0)) < 4 && arm(flanks([tram], 0, 0, 0)) > 3.5);
  assert.equal(arm(flanks([{ ...tram, tall: 1.4 }], 0, 0, 0)), 7.6, "it looks over a car");
  assert.equal(arm(flanks([{ ...tram, y: 3.2 }], 0, 0, 0)), 7.6, "beside him");
  assert.equal(arm(flanks([{ ...tram, x: 0 }], 0, 0, 0)), 7.6, "the one he sits in");
});
test("a bench does not stop the camera, a trunk of the same width does", () => {
  const back = (low: boolean) => reach(0, 0, 1.3, -4, 0, 0.3, [], () => -100, [{ x: -0.7, y: 0, r: 0.34, low }]);
  assert.equal(back(true), 1);
  assert.ok(back(false) < 0.1);
});
