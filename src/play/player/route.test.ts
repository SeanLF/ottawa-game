import assert from "node:assert/strict";
import { test } from "node:test";
import { net, route, smoothed } from "./route.ts";

const long = (w: readonly number[]) => {
  let s = 0;
  for (let k = 2; k < w.length; k += 2) s += Math.hypot(w[k] - w[k - 2], w[k + 1] - w[k - 1]);
  return s;
};
const town = (() => {
  const ways: number[][] = [],
    id = (i: number, j: number) => j * 11 + i;
  for (let j = 0; j < 11; j += 1)
    for (let i = 0; i < 11; i += 1) {
      if (i < 10) ways.push([3, id(i, j), id(i + 1, j), 0, i * 100, j * 100, (i + 1) * 100, j * 100]);
      if (j < 10 && !(j === 4 && i !== 7))
        ways.push([3, id(i, j), id(i, j + 1), 0, i * 100, j * 100, i * 100, (j + 1) * 100]);
    }
  return net(ways);
})();
test("a river with one bridge is crossed on the bridge", () => {
  const way = route(town, { x: 10, y: 3 }, { x: 20, y: 903 }) as number[];
  let over = 0;
  for (let k = 2; k < way.length; k += 2)
    if (way[k - 1] <= 400 && way[k + 1] >= 500) {
      over += 1;
      assert.equal(way[k], 700);
    }
  assert.equal(over, 1);
  assert.deepEqual([way[0], way[1], ...way.slice(-2)], [10, 3, 20, 903]);
});
test("the way with few corners wins from a staircase of the same length", () => {
  const way = route(town, { x: 0, y: 500 }, { x: 500, y: 1000 }) as number[];
  let corners = 0;
  for (let k = 4; k < way.length; k += 2) {
    const a = Math.atan2(way[k - 1] - way[k - 3], way[k - 2] - way[k - 4]),
      b = Math.atan2(way[k + 1] - way[k - 1], way[k] - way[k - 2]);
    if (Math.abs(Math.sin(a - b)) > 0.5) corners += 1;
  }
  assert.equal(corners, 1);
  assert.ok(Math.abs(long(way) - 1000) < 1);
});
test("both ends on one street need no detour", () => {
  const way = route(town, { x: 90, y: 2 }, { x: 15, y: -2 }) as number[];
  assert.ok(long(way) < 80, `${long(way)}`);
});
test("a closed piece is walked round, and far from every street there is no way", () => {
  const way = route(
    town,
    { x: 10, y: 0 },
    { x: 290, y: 0 },
    (at) => !(at[0] === 100 && at[1] === 0 && at[2] === 200),
  ) as number[];
  assert.ok(long(way) > 470);
  assert.equal(route(town, { x: 0, y: 0 }, { x: 5000, y: 5000 }), null);
});
test("corners become round, stay inside the corner and points are two metres apart", () => {
  const p = smoothed([0, 0, 100, 0, 100, 100]);
  p.forEach((q, k) => {
    if (k && k < p.length - 1) {
      const l = Math.hypot(q.x - p[k - 1].x, q.y - p[k - 1].y);
      assert.ok(l > 1.7 && l < 2.01, `${l}`);
    }
    if (k > 1) {
      const turn =
        Math.atan2(p[k].y - p[k - 1].y, p[k].x - p[k - 1].x) -
        Math.atan2(p[k - 1].y - p[k - 2].y, p[k - 1].x - p[k - 2].x);
      assert.ok(Math.abs(turn) < 0.5, `${turn}`);
    }
    assert.ok(q.x <= 100 && q.y >= 0 && Math.min(q.y, 100 - q.x) < 3);
  });
  assert.deepEqual(
    [p[0], p[p.length - 1]],
    [
      { x: 0, y: 0 },
      { x: 100, y: 100 },
    ],
  );
});
