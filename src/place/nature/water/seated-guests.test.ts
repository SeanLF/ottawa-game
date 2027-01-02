import assert from "node:assert/strict";
import { test } from "node:test";
import rules from "./boaters.json" with { type: "json" };
import { guestsAt, seatsAt } from "./seated-guests.ts";
import { postsAt } from "./skate-facilities.ts";
import { across, placed, roundThings, type Stop } from "./skating-lanes.ts";

const {
    huts,
    fire,
    hut: [long, deep],
  } = rules.winter,
  stop = (k: number, half = 14): Stop => ({
    line: 1,
    k,
    x: k * 5,
    y: -5000,
    ux: 1,
    uy: 0,
    left: half,
    right: half,
    level: 63.75,
  });
const all = Array.from({ length: 480 }, (_, k) => ({ n: stop(k), p: placed(stop(k)), guests: guestsAt(stop(k)) }));

test("every hut has somebody who sells and somebody who buys", () => {
  for (const { p, guests } of all) if (p.hut >= 0) assert.ok(guests.length >= 2);
});
test("a fire burns between two huts, on their side of the canal", () => {
  const fires = all.filter(({ p }) => p.fire);
  assert.ok(fires.length > 5);
  for (const { n, p } of fires)
    for (const o of [-1, 1]) {
      const q = placed(n, o);
      assert.ok(q.hut >= 0 && q.side === p.side);
    }
});
test("guests stand on the ice, not in the wall of a hut and not in the fire", () => {
  for (const { p, n, guests } of all)
    for (const g of guests) {
      const wall = p.side > 0 ? 14 - (g.y + 5000) : 14 + (g.y + 5000),
        along = Math.abs(g.x - n.x),
        over = Math.abs(huts.back - wall);
      assert.ok(wall > 1);
      if (p.hut >= 0)
        assert.ok(along > long / 2 + 0.25 || over > deep / 2 + 0.6 || over < deep / 2 - 0.3, `${along} ${over}`);
      if (p.fire) assert.ok(Math.hypot(along, fire.back - wall) > fire.round + 0.5);
    }
});
test("where the canal is narrow nobody stands in the way", () => {
  for (let k = 0; k < 96; k += 1) assert.equal(guestsAt(stop(k, 8)).length, 0);
});
test("every fire and bench keeps all the seats saved for the frozen canal", () => {
  for (const { n, p } of all) {
    const seats = seatsAt(n);
    assert.equal(seats.length, (p.fire ? 4 : 0) + (p.bench ? 2 : 0));
    assert.ok(seats.every((g) => g.does === "sit"));
  }
});
test("downtown, two huts and a fire stand between every two bridges, and no other hut close by", () => {
  for (const {
    at: [x, y],
  } of rules.winter.rests.filter((r) => r.as === "pair" && r.at[1] > -100))
    for (const slip of [-2.4, 0, 1.9]) {
      const u = [-0.88, 0.47],
        l = Math.hypot(...u),
        row = Array.from({ length: 37 }, (_, n): Stop => {
          const s = (n - 18) * 5 + slip;
          return {
            line: 43,
            k: 600 + n,
            x: x + (u[0] / l) * s,
            y: y + (u[1] / l) * s,
            ux: u[0] / l,
            uy: u[1] / l,
            left: 10,
            right: 12,
            level: 63.8,
          };
        }),
        at = row.map((n) => placed(n));
      assert.equal(at.filter((p) => p.hut >= 0).length, 2, `${x} ${slip}`);
      assert.equal(at.filter((p) => p.fire).length, 1);
      row.forEach((n, k) => {
        if (k && k < 36)
          for (const o of [-1, 1])
            assert.deepEqual([placed(n, o).hut, placed(n, o).fire], [at[k + o].hut, at[k + o].fire]);
      });
    }
});
test("skaters keep clear of everything solid on the ice", () => {
  for (const { n } of all)
    for (const side of [-1, 0, 1]) {
      const y = n.y + across(n, side, roundThings(n, 3.2));
      for (const p of postsAt(n)) assert.ok(Math.abs(p.y - y) > p.r + 0.35, `${n.k} ${side}`);
    }
});
