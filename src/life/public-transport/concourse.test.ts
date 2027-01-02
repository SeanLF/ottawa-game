import assert from "node:assert/strict";
import { test } from "node:test";
import { flight, standing } from "../../place/ground/stairs/stair-flight.ts";
import { barriers } from "../../place/ground/underground/barriers.ts";
import { lookup, parted } from "../../place/ground/underground/passages.ts";
import { doorAt, halls, roomOf, spotOf, stairsOf, wellsOf } from "./concourse.ts";

const crossed = (walls: number[], a: number[], b: number[], z: number): boolean => {
  for (let k = 0; k < walls.length; k += 8) {
    const [ax, ay, bx, by, from, to, base] = walls.slice(k, k + 7),
      k2 = (b[0] - a[0]) * (by - ay) - (b[1] - a[1]) * (bx - ax),
      t = ((ax - a[0]) * (by - ay) - (ay - a[1]) * (bx - ax)) / k2,
      u = ((ax - a[0]) * (b[1] - a[1]) - (ay - a[1]) * (b[0] - a[0])) / k2;
    if (t > 0 && t < 1 && u >= 0 && u <= 1 && z + 0.8 > base + from && z + 0.8 < base + to) return true;
  }
  return false;
};
for (const h of halls) {
  const room = roomOf(h),
    floor = lookup([room.floor]),
    roof = lookup([room.roof]),
    flights = stairsOf(h).map(flight),
    walls = barriers(room.walls.map(([, n]) => n)),
    on = (x: number, y: number): number | null => flights.map((f) => standing(f, x, y)).find((z) => z !== null) ?? null;
  test(`${h.name}: he walks from the passage up to both platforms, and no wall and no jump is in the way`, () => {
    for (const side of [1, -1]) {
      const way = [
          [-0.02, 0],
          [1, 0],
          [3, 3 * side],
          [3.2, 7.33 * side],
          [4.4, 7.33 * side],
          [12.6, 7.33 * side],
        ],
        path: number[][] = [];
      way.slice(1).forEach(([u, v], k) => {
        const [p, q] = way[k];
        for (let t = 0; t < 1; t += 0.02) path.push(spotOf(h, p + (u - p) * t, q + (v - q) * t));
      });
      let z = h.floor;
      path.forEach(([x, y], k) => {
        const now = floor(x, y) ?? on(x, y);
        assert.ok(now !== null && Math.abs(now - z) < 0.35, `${side} ${k} ${z} ${now}`);
        if (k) assert.equal(crossed(walls, path[k - 1], [x, y], now), false, `${side} ${k}`);
        z = now;
      });
      assert.ok(h.level - z < 0.3);
    }
  });
  test(`${h.name}: nobody falls into a stair from the platform, and its ceiling is over his head`, () => {
    for (const side of [1, -1])
      for (const [a, b] of [
        [
          [8, 5],
          [8, 7.3],
        ],
        [
          [8, 9.2],
          [8, 7.3],
        ],
        [
          [4, 7.3],
          [5, 7.3],
        ],
      ])
        assert.equal(crossed(walls, spotOf(h, a[0], a[1] * side), spotOf(h, b[0], b[1] * side), h.level), true);
    const [x, y] = spotOf(h, 5, 0);
    assert.ok((roof(x, y) ?? 0) - h.floor > 2.4);
  });
  test(`${h.name}: the wall of the passage opens at the door only`, () => {
    const [a, b] = [spotOf(h, 0, -9), spotOf(h, 0, 9)],
      left = parted([[2, [...a, 1, 0, h.floor, h.roof, ...b, 1, 0, h.floor, h.roof]]], doorAt, 2);
    assert.equal(left.length, 2);
    assert.equal(parted([[2, [...a, 1, 0, h.floor, h.roof, ...b, 1, 0, h.floor, h.roof]]], doorAt).length, 1);
  });
  test(`${h.name}: the opening in the platform holds the whole stair`, () => {
    for (const well of wellsOf(h)) {
      let area = 0;
      well.forEach(([x, y], k) => {
        const [u, v] = well[(k + 1) % 4];
        area += (x * v - u * y) / 2;
      });
      assert.ok(area > 8.2 * 2.1);
    }
  });
}
