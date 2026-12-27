import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { busy, planOf, rally, strolling } from "./plan.ts";
import { type Beach, edges, inside, REACH, type Sands, toWater } from "./shore.ts";

/** Sand from 0 to 40 m north, water north of it. The water lies on the left when the line runs west to east. */
const beach: Beach = {
  name: "Test",
  x: 60,
  y: 20,
  sand: [
    [0, 0],
    [120, 0],
    [120, 40],
    [0, 40],
  ],
  shore: [
    [
      [-10, 40],
      [60, 40],
      [130, 40],
    ],
  ],
  chairs: [[60, 35.5, Math.PI / 2, 1]],
};
test("the way to the water is positive in the water and negative on the sand", () => {
  assert.ok(Math.abs(toWater(beach.shore, 50, 45) - 5) < 1e-9);
  assert.ok(Math.abs(toWater(beach.shore, 50, 30) + 10) < 1e-9);
  assert.ok(toWater(beach.shore, 60, 41) > 0 && toWater(beach.shore, 60, 39) < 0);
});
test("the painted map says the same as the sum, to a few centimetres", () => {
  const n = 160,
    map = edges([beach], -20, -40, n),
    read = (x: number, y: number, c: number): number =>
      (map[((Math.floor(y) + 40) * n + Math.floor(x) + 20) * 2 + c] / 255 - 0.5) * 2 * REACH;
  for (const [x, y] of [
    [50, 45],
    [60, 41],
    [60, 38],
    [20, 33],
    [100, 52],
  ])
    assert.ok(Math.abs(read(x, y, 0) - toWater(beach.shore, x + 0.5, y + 0.5)) < 0.1, `${x} ${y}`);
  assert.ok(read(60, 20, 1) > 15 && read(60, 38, 1) > 1 && read(60, 38, 1) < 2 && read(60, 45, 1) < -5);
  assert.ok(read(60, -39, 0) < -15.9);
});
test("towels lie on the sand, swimmers stand in the water, and nobody lies under the lifeguard", () => {
  const { groups, swimmers, strolls } = planOf(beach, [{ x: 60, y: 35.5, r: 2.5 }]);
  assert.ok(groups.length > 25 && swimmers.length > 10 && strolls.length > 2);
  for (const g of groups) {
    assert.ok(
      inside(beach.sand, g.x, g.y) && toWater(beach.shore, g.x, g.y) <= -5 && Math.hypot(g.x - 60, g.y - 35.5) > 5,
    );
    assert.ok(Math.sin(g.face) > 0.9);
  }
  for (const s of swimmers) assert.ok(toWater(beach.shore, s.x, s.y) > 1 && s.deep > 0.1 && s.deep <= 1.25);
  assert.ok(groups.every((g, k) => !k || g.luck >= groups[k - 1].luck));
  for (let t = 0; t < 400; t += 7) {
    const at = strolling(strolls[0], t),
      wet = toWater(beach.shore, at.x, at.y);
    assert.ok(wet < -1.5 && wet > -1.7, `${wet}`);
  }
});
test("a beach is full on a hot Sunday, half full on a Wednesday, and empty at night, in rain and in winter", () => {
  assert.ok(busy(7, 14.5, true, 0) > 0.95);
  assert.ok(busy(7, 14.5, false, 0) < 0.6);
  for (const [month, hour] of [
    [7, 23],
    [7, 4],
    [1, 14],
    [12, 14],
    [10, 14],
  ])
    assert.equal(busy(month, hour, true, 0), 0);
  assert.ok(busy(7, 14.5, true, 0.6) < 0.1);
  assert.ok(busy(7, 9, true, 0) < busy(7, 12, true, 0));
});
test("the ball flies over the net and is hit where a player stands", () => {
  for (let k = 0; k < 60; k += 1) {
    const { ball, players } = rally(3.4, k * 1.7 + 1e-6),
      last = rally(3.4, k * 1.7 - 1e-6);
    assert.ok(Math.min(...players.map((p) => Math.hypot(p.across - ball[0], p.along - ball[1]))) < 0.05, `hit ${k}`);
    if (k) assert.ok(Math.hypot(last.ball[0] - ball[0], last.ball[1] - ball[1], last.ball[2] - ball[2]) < 0.01);
    if (k)
      players.forEach((p, q) => {
        assert.ok(Math.hypot(p.across - last.players[q].across, p.along - last.players[q].along) < 0.05);
      });
    let over = 0;
    for (let u = 0; u < 1.7; u += 0.02) {
      const at = rally(3.4, k * 1.7 + u).ball;
      if (Math.abs(at[0]) < 0.15) over = Math.max(over, at[2]);
    }
    assert.ok(over > 2.6, `over the net at ${over}`);
  }
});
const file = new URL("../../../../grow/page/models/far/beaches-1.json", import.meta.url);
let real: Sands | null = null;
try {
  real = JSON.parse(readFileSync(file, "utf8")) as Sands;
} catch {
  real = null;
}
test("the four beaches are there and have room for people", { skip: real ? false : "the city is not here" }, () => {
  for (const name of ["Mooney's Bay Beach", "Britannia Beach", "Westboro Beach", "Petrie Island Beach"]) {
    const one = real?.beaches.find((b) => b.name === name);
    assert.ok(one, name);
    const { groups, swimmers } = planOf(
      one,
      one.chairs.map(([x, y]) => ({ x, y, r: 2.5 })),
    );
    assert.ok(groups.length >= 40 && swimmers.length >= 12, `${name} ${groups.length} ${swimmers.length}`);
    for (const [x, y, turn] of one.chairs)
      assert.ok(
        toWater(one.shore, x + Math.cos(turn) * 9, y + Math.sin(turn) * 9) > 0,
        `${name}: the chair looks away from the water`,
      );
  }
});
