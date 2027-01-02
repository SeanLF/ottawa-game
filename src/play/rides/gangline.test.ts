import assert from "node:assert/strict";
import { test } from "node:test";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { parked, roll, rows, type Wish } from "../player/move.ts";
import { allowed, along, around, closed, dogAt, doing, longOf, pairs, room } from "./gangline.ts";

const row = rows.dogsled,
  { team } = row,
  none: Wish = { ahead: 0, side: 0, go: 0, brake: 0, hurry: false, look: 0 },
  flat = { slope: 0, most: Infinity },
  home = { x: 0, y: 0, face: 0 };
if (!team) throw new Error("the sled has a team");
const ridden = (seconds: number, wish: Partial<Wish>, m: Motion = parked()): Motion => {
  for (let t = 0; t < seconds; t += 1 / 60) roll(row, m, { ...none, ...wish }, flat, 1 / 60);
  return m;
};

test("a straight line goes straight on, a bent one turns by its bend and keeps its length", () => {
  assert.deepEqual(along(home, 0, 5), { x: 5, y: 0, face: 0 });
  let long = 0,
    was = home;
  for (let d = 0.1; d <= 7; d += 0.1) {
    const p = along(home, 0.2, d);
    long += Math.hypot(p.x - was.x, p.y - was.y);
    was = p;
  }
  assert.ok(Math.abs(long - 7) < 0.02);
  assert.ok(Math.abs(was.face - 1.4) < 0.03);
});
test("the leaders turn before the sled", () => {
  const m = ridden(1.2, { go: 1, side: 1 }, ridden(6, { go: 1 })),
    lead = dogAt({ x: 0, y: 0, face: m.face }, m.bend, team, 1, 4);
  assert.ok(m.bend < -0.02 && lead.face < m.face - 0.1, `${m.bend}`);
});
test("a wall ahead closes the line up and brings the sled to a stand before the dogs reach it", () => {
  const wall = 90,
    m = parked();
  let x = 0,
    nose = 0;
  for (let t = 0; t < 30; t += 1 / 60) {
    const free = room({ x, y: 0, face: m.face }, m.bend, team, m.vx, row.brake, (a) => a < wall),
      most = allowed(team, row.brake, free);
    roll(row, m, { ...none, go: most > 0.4 ? 1 : 0, hurry: true }, { slope: 0, most }, 1 / 60);
    x += m.vx / 60;
    nose = Math.max(nose, dogAt({ x, y: 0, face: 0 }, m.bend, team, closed(team, free), 5).x);
  }
  assert.ok(nose < wall && x > wall - longOf(team), `${nose} ${x}`);
  assert.ok(Math.abs(m.vx) < 0.2);
});
test("cars see every dog: each pair has its place on the road", () => {
  const boxes = pairs(home, 0.1, team, 1);
  assert.equal(boxes.length, team.pairs);
  for (let dog = 0; dog < team.pairs * 2; dog += 1) {
    const p = dogAt(home, 0.1, team, 1, dog),
      b = boxes[Math.floor(dog / 2)];
    assert.ok(Math.abs(-(p.x - b.x) * b.dy + (p.y - b.y) * b.dx) < b.wide / 2);
  }
});
test("it starts slowly and runs fast", () => {
  assert.ok(ridden(1, { go: 1 }).vx < 3.2);
  assert.ok(ridden(25, { go: 1, hurry: true }).vx > 9);
});
test("the dogs lie down one after the other when the sled stands for a while, and are up at once when it goes", () => {
  const down = (still: number) => [0, 1, 2, 3, 4, 5].filter((dog) => doing(0, still, dog) === "lie").length;
  assert.deepEqual([down(5), down(9.1), down(30)], [0, 1, 6]);
  assert.ok(down(14) > 1 && down(14) < 6);
  assert.equal(doing(4, 0, 3), "run");
});
test("the line folds away from a wall beside it, and stays as it is where there is room", () => {
  const wall = () => (_: number, y: number) => y < 2;
  const bend = around(home, 0.2, team, wall);
  assert.ok(bend < 0.12 && bend > -0.2, `${bend}`);
  for (let d = 0; d < longOf(team); d += 0.2) assert.ok(along(home, bend, d).y < 2.2);
  assert.equal(
    around(home, 0.13, team, () => () => true),
    0.13,
  );
});
