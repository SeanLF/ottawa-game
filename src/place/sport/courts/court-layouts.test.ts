import assert from "node:assert/strict";
import { test } from "node:test";
import { barrier, type Line, run } from "../../street/furniture/fences.ts";
import { taken } from "../rinks/rink-clearance.ts";
import { aimOf, beside, fenced, onto, spot, swing, yards } from "./court-layouts.ts";
import { marks } from "./court-lines.ts";
import rules from "./courts.json" with { type: "json" };
import table from "./places.json" with { type: "json" };

const rows = table.fences as unknown as Record<string, Line[]>,
  ring = [
    [0, 0],
    [30, 0],
    [30, 36],
    [0, 36],
  ] as [number, number][],
  NAMES = ["fence_board", "fence_mesh"];
const wall = barrier();
for (const [key, list] of Object.entries(rows)) {
  const [i, j] = key.split(",").map(Number);
  for (const l of list) wall.add(run(l, i, j), l[1] / 100);
}
test("the low fence along a court goes, the rest of the same fence stays", () => {
  const [kept, ...more] = beside([0, 100, 5, -4000, -50, 4000, 0, 3000, 0, 0, -2000], 0, 0, [ring]);
  assert.deepEqual(kept, [0, 100, 5, -4000, -50, 4000, 0]);
  assert.deepEqual(more, [[0, 100, 5, 3000, -50, 0, -2000]]);
});
test("a fence far from every court is told as it was", () => {
  const line: Line = [0, 100, 5, 100, 100, 900, 0];
  assert.deepEqual(beside(line, 200, 200), [line]);
});
test("the fence of a court takes the mesh of the furniture, and without that kind it is not drawn", () => {
  const [key, list] = Object.entries(rows)[0];
  assert.ok(fenced(key, [], NAMES).every(([shape, tall]) => shape === 1 && tall === 300));
  assert.equal(fenced(key, [], NAMES).length, list.length);
  assert.equal(fenced(key, [], ["fence_board"]).length, 0);
});
test("no fence leaves its block", () => {
  for (const list of Object.values(rows))
    for (const l of list) {
      let [x, y] = [0, 0];
      for (let k = 3; k < l.length; k += 2) {
        x += l[k];
        y += l[k + 1];
        assert.ok(x >= 0 && x <= 12800 && y >= 0 && y <= 12800, `${x} ${y}`);
      }
    }
});
test("everybody gets in through each gate, and nowhere beside it", () => {
  for (const { name, gates, ring: at } of yards) {
    assert.ok(gates.length > 0, `${name} has no gate`);
    for (const [x, y, turn] of gates) {
      assert.equal(wall.posts(x, y, rules.gate.wide / 2 - 0.05).length, 0, `${name} is shut at ${x} ${y}`);
      for (const s of [-1.1, 1.1])
        assert.ok(
          wall.posts(x + Math.cos(turn) * s, y + Math.sin(turn) * s, 0.4).length > 0,
          `${name} is open beside the gate ${x} ${y}`,
        );
    }
    assert.equal(at.length, 4);
  }
});
test("courts lie in their yard with room to run, and nothing grows there", () => {
  for (const { name, courts, ring: at } of yards)
    for (const c of courts) {
      const [l, w] = rules.sports[c.sport].size,
        clear = taken(c.at[0] - 40, c.at[1] - 40, 80);
      assert.ok(clear, name);
      for (const [u, v] of [
        [0, 0],
        [l / 2 + 0.4, w / 2],
        [-l / 2 - 0.4, -w / 2],
      ])
        assert.ok(clear(...spot(c, u, v)), `${name} ${at}`);
    }
});
test("a tennis court has its service lines 6.4 m from the net and room for pickleball on it", () => {
  const own = marks("tennis"),
    all = marks("tennis", "pickleball");
  assert.ok(
    own.some(({ at: [a, b] }) => a[0] === 6.4 && b[0] === 6.4) &&
      own.some(({ at: [a, b] }) => a[0] === -6.4 && b[0] === -6.4),
  );
  assert.ok(all.length > own.length && all.slice(own.length).every((s) => s.second));
});
test("a gate opens for somebody near and falls shut behind him", () => {
  let open = 0;
  for (let k = 0; k < 60; k += 1) open = swing(open, 1, 1 / 60);
  assert.equal(open, 1);
  for (let k = 0; k < 60; k += 1) open = swing(open, 9, 1 / 60);
  assert.equal(open, 0);
});
test("a look along the court sends the ball straight down it, a look to the left sends it to the left", () => {
  for (const {
    courts: [court],
  } of yards)
    for (const side of [-1, 1] as const) {
      const long = rules.sports[court.sport].size[0],
        [x, y] = spot(court, (side * long) / 2, 1.5),
        at = onto(court, x, y),
        ahead = court.turn + (side < 0 ? 0 : Math.PI);
      assert.ok(Math.abs(at[0] - (side * long) / 2) < 1e-6 && Math.abs(at[1] - 1.5) < 1e-6);
      assert.ok(Math.abs(aimOf(court, at, ahead + 4 * Math.PI, long) - 1.5) < 1e-6);
      const [lx, ly] = [x + Math.cos(ahead + 0.1) * long, y + Math.sin(ahead + 0.1) * long],
        there = onto(court, lx, ly);
      assert.ok((there[1] - 1.5) * (aimOf(court, at, ahead + 0.1, long) - 1.5) > 0);
    }
});
