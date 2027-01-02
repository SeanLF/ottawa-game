import assert from "node:assert/strict";
import { test } from "node:test";
import rules from "./boaters.json" with { type: "json" };
import { byBlock, sheet } from "./shallow-grid.ts";
import { facing } from "./skate-facilities.ts";
import file from "./skateway-1.json" with { type: "json" };
import { banks, beside, type Course, curve, iceIn, stopsOf, sweptBy } from "./skating-course.ts";
import { onward, placed, type Stop, whereOn, wide } from "./skating-lanes.ts";

const course = file as unknown as Course,
  stops = stopsOf(course),
  on = iceIn(course),
  known = new Map(stops.map((n) => [`${n.line}:${n.k}`, n])),
  lineOf = (line: number) => stops.filter((n) => n.line === line),
  gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const area = (ring: readonly (readonly number[])[]) =>
  Math.abs(
    ring.reduce((s, p, k) => {
      const q = ring[(k + 1) % ring.length];
      return s + p[0] * q[1] - p[1] * q[0];
    }, 0),
  ) / 2;
const huts = stops.flatMap((n) => {
  const p = placed(n);
  if (p.hut < 0 || !wide(n)) return [];
  const [x, y] = facing(n, p.side, rules.winter.huts.back).put(0, 0, 0);
  return [{ x, y, n }];
});

test("one line of ice runs from Rideau Street to Hartwells, and one closes round Dow's Lake", () => {
  const main = lineOf(43),
    lake = lineOf(1000);
  assert.ok(gap(main[0], { x: -283, y: -3970 }) < 20);
  assert.ok(gap(main[main.length - 1], { x: 177, y: 414 }) < 20);
  assert.ok(lake.every((n) => n.round === lake.length) && gap(lake[0], lake[lake.length - 1]) < 6);
  assert.ok(
    lake.some((n) => main.some((m) => gap(n, m) < n.left + m.left)),
    "nobody gets from the canal to the lake",
  );
});
test("a line has a stop about every five metres and never turns a corner", () => {
  for (const n of stops) {
    const m = known.get(`${n.line}:${n.round ? (n.k + 1) % n.round : n.k + 1}`);
    if (!m) continue;
    assert.ok(gap(n, m) > 4 && gap(n, m) < 6, `${n.line}:${n.k} ${gap(n, m)}`);
    assert.ok(n.ux * m.ux + n.uy * m.uy > 0.9, `${n.line}:${n.k} bends`);
  }
});
test("south of the blocks with water the whole lane lies on the ice", () => {
  for (const n of stops)
    if (n.y < -2510)
      for (const o of [n.left - 0.6, 0, 0.6 - n.right])
        assert.ok(on(n.x - n.uy * o, n.y + n.ux * o), `${n.line}:${n.k} ${o}`);
});
test("a hut is never further than 100 m away on the ice", () => {
  for (const n of stops) {
    const far = Math.min(...huts.map((h) => gap(h, n)));
    assert.ok(far < 100 || n.line === 42, `${n.line}:${n.k} at ${n.x},${n.y}: ${far}`);
  }
});
test("every rest place has all its huts", () => {
  const { rests, rows } = rules.winter;
  for (const {
    name,
    at: [x, y],
    as,
  } of rests) {
    const n = stops.reduce((a, b) => (gap(b, { x, y }) < gap(a, { x, y }) ? b : a));
    assert.ok(gap(n, { x, y }) < 5, `${name} lies beside the line`);
    assert.equal(
      huts.filter((h) => h.n.line === n.line && Math.abs(h.n.k - n.k) < 8).length,
      rows[as as keyof typeof rows].huts.length,
      `${name} ${x},${y}`,
    );
  }
});
test("no hut stands in another hut or on the way of the other line", () => {
  huts.forEach((h, k) => {
    for (const o of huts.slice(k + 1)) assert.ok(gap(h, o) > 4, `${h.n.line}:${h.n.k} and ${o.n.line}:${o.n.k}`);
  });
  for (const h of huts)
    for (const n of stops)
      if (n.line !== h.n.line) assert.ok(gap(h, n) > 8, `${h.n.line}:${h.n.k} on ${n.line}:${n.k}`);
});
test("on a closed line one skates on and on and never turns round", () => {
  const { round = 0 } = lineOf(1000)[0];
  let ride = { line: 1000, s: 2.4, forth: false, side: 0.4 },
    was = whereOn(known, ride, () => [3, 3]);
  for (let k = 0; k < round * 2; k += 1) {
    ride = onward(known, ride, 4);
    const at = whereOn(known, ride, () => [3, 3]);
    assert.ok(!ride.forth && at && was && gap(at, was) < 8, `lost at ${ride.s}`);
    was = at;
  }
});
test("a round curve has as many points as asked and its ends meet", () => {
  const ring = curve(
    [
      [0, 0],
      [100, 0],
      [100, 80],
      [0, 80],
    ],
    5,
    true,
    12,
  );
  assert.equal(ring.length % 12, 0);
  assert.ok(Math.hypot(ring[0][0] - ring[ring.length - 1][0], ring[0][1] - ring[ring.length - 1][1]) < 7);
});
test("the swept lane is widest in its middle and ends where the row says", () => {
  const row = Array.from(
      { length: 9 },
      (_, k): Stop => ({ line: 1, k, x: k * 5, y: 0, ux: 1, uy: 0, left: 10, right: 14, level: 0 }),
    ),
    swept = sweptBy(row);
  assert.deepEqual(swept(20, 0), [10, 14]);
  assert.ok(Math.min(...swept(20, 12)) < 0);
  assert.ok(Math.min(...swept(20, -12)) > 0);
  assert.ok(Math.min(...swept(20, 60)) < -20);
});
test("the sheet of ice covers its outline once, and every face looks up", () => {
  let all = 0;
  for (const tris of byBlock(course.ice).values()) {
    const { rows, index } = sheet(tris, () => [0]);
    for (let k = 0; k < index.length; k += 3) {
      const [a, b, c] = [index[k] * 3, index[k + 1] * 3, index[k + 2] * 3],
        twice = (rows[b] - rows[a]) * (rows[c + 1] - rows[a + 1]) - (rows[c] - rows[a]) * (rows[b + 1] - rows[a + 1]);
      assert.ok(twice > -1e-3);
      all += twice / 2;
    }
  }
  const whole = course.ice.reduce((s, ring) => s + area(ring), 0);
  assert.ok(Math.abs(all - whole) < whole * 0.001, `${all} of ${whole}`);
});
test("asking only the shore round a spot says the same as asking all of it", () => {
  const { shore } = file as unknown as Course,
    near = beside(shore, 8);
  let yes = 0;
  for (const line of shore)
    for (let k = 0; k < line.length; k += 7)
      for (const off of [-40, -9, -7.9, 0, 5, 7.9, 8.1, 33]) {
        const [x, y] = [line[k][0] + off, line[k][1] - off / 3],
          full = banks(shore, x, y) < 8;
        yes += Number(full);
        assert.equal(near(x, y), full, `${x} ${y}`);
      }
  assert.ok(yes > 100);
});
