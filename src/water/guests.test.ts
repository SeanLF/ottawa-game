import assert from "node:assert/strict";
import { test } from "node:test";
import { guestsAt } from "./guests.ts";
import { placed, type Stop } from "./lane.ts";
import rules from "./life.json" with { type: "json" };

const { huts, fire, hut: [long, deep] } = rules.winter, stop = (k: number, half = 14): Stop => ({ line: 1, k, x: k * 5, y: 0, ux: 1, uy: 0, left: half, right: half, level: 63.75 });
const all = Array.from({ length: 480 }, (_, k) => ({ n: stop(k), p: placed(k), guests: guestsAt(stop(k)) }));

test("every hut has somebody who sells and somebody who buys", () => { for (const { p, guests } of all) if (p.hut >= 0) assert.ok(guests.length >= 2); });
test("a fire burns between two huts, on their side of the canal", () => {
  const fires = all.filter(({ p }) => p.fire); assert.ok(fires.length > 5);
  for (const { n, p } of fires) for (const o of [-1, 1]) { const q = placed(n.k + o); assert.ok(q.hut >= 0 && q.side === p.side); }
});
test("guests stand on the ice, not in the wall of a hut and not in the fire", () => {
  for (const { p, n, guests } of all) for (const g of guests) {
    const wall = p.side > 0 ? 14 - g.y : 14 + g.y, along = Math.abs(g.x - n.x), over = Math.abs(huts.back - wall); assert.ok(wall > 1);
    if (p.hut >= 0) assert.ok(along > long / 2 + 0.25 || over > deep / 2 + 0.6 || over < deep / 2 - 0.3, `${along} ${over}`);
    if (p.fire) assert.ok(Math.hypot(along, fire.back - wall) > fire.round + 0.5);
  }
});
test("where the canal is narrow nobody stands in the way", () => { for (let k = 0; k < 96; k += 1) assert.equal(guestsAt(stop(k, 8)).length, 0); });
