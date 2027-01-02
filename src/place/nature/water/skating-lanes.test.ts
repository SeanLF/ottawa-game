import assert from "node:assert/strict";
import { test } from "node:test";
import rules from "./boaters.json" with { type: "json" };
import { across, type Edges, onward, placed, roundThings, type Stop, whereOn } from "./skating-lanes.ts";

const one = (): Edges => [1, 1];
const stop = (k: number, more: Partial<Stop> = {}): Stop => ({
  line: 1,
  k,
  x: k * 5,
  y: 0,
  ux: 1,
  uy: 0,
  left: 12,
  right: 8,
  level: 63.75,
  ...more,
});
const known = new Map([0, 1, 2, 3].map((k) => [`1:${k}`, stop(k, { left: 12 + k, right: 8 - k })]));
test("nobody skates closer to a wall than the edge allows", () => {
  for (const side of [-1, -0.3, 0, 0.8, 1])
    for (const n of known.values()) {
      const o = across(n, side, [3, 3]);
      assert.ok(o <= n.left - 3 + 1e-9 && o >= -(n.right - 3) - 1e-9, `${side} ${o}`);
    }
});
test("a channel narrower than the edge keeps people in the middle", () => {
  assert.equal(across(stop(0, { left: 2, right: 2 }), 1, [3, 3]), 0);
});
test("people keep right: both directions pass left of each other", () => {
  const there = whereOn(known, { line: 1, s: 1.5, forth: true, side: 0.5 }, one),
    back = whereOn(known, { line: 1, s: 1.5, forth: false, side: 0.5 }, one);
  assert.ok(there && back && there.y < back.y);
});
test("a ride turns round where the known water ends", () => {
  let ride = { line: 1, s: 2.8, forth: true, side: 0.2 };
  for (let k = 0; k < 40; k += 1) {
    ride = onward(known, ride, 1.3);
    assert.ok(whereOn(known, ride, one), `lost at ${ride.s}`);
  }
});
test("nobody skates through a hut or a bench", () => {
  const { huts, benches } = rules.winter,
    [, deep] = rules.winter.hut;
  for (let k = 0; k < 96; k += 1)
    for (const side of [-1, -0.4, 0.4, 1]) {
      const n = stop(k, { left: 14, right: 14 }),
        p = placed(n),
        o = across(n, side, roundThings(n, 3.2)),
        fromWall = p.side > 0 ? 14 - o : 14 + o;
      if (p.hut >= 0) assert.ok(fromWall > huts.back + deep / 2 + 1.25, `hut at ${k}: ${fromWall}`);
      if (p.bench) assert.ok(Math.abs(fromWall - benches.back) > 0.8, `bench at ${k}: ${fromWall}`);
    }
});
