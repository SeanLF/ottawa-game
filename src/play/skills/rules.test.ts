import assert from "node:assert/strict";
import { test } from "node:test";
import { rows } from "../player/move.ts";
import { grown, learned, level, most, type Points, skillOf, table, type Worn } from "./rules.ts";

const ride = (points: Points, worn: Worn, metres: number, step: number, at: (m: number) => [number, number]) => {
  let now = { points, worn, ups: [] as { at: number }[] },
    ups = 0;
  for (let m = 0; m < metres; m += step) {
    const [x, y] = at(m);
    now = learned(now.points, now.worn, { what: "rode", kind: "bike", much: step }, { x, y, t: m / 9 });
    ups += now.ups.length;
  }
  return { ...now, all: ups };
};
test("about a minute on a bike along new streets makes the first level, and an hour the last", () => {
  const minute = ride({}, new Map(), 700, 25, (m) => [m, 0]),
    hour = ride({}, new Map(), 40000, 25, (m) => [m, 0]);
  assert.equal(level(minute.points.cycling).at, 1);
  assert.equal(level(hour.points.cycling).at, table.most);
  assert.equal(hour.all, table.most);
});
test("riding round one block all day teaches next to nothing", () => {
  const round = ride({}, new Map(), 30000, 25, (m) => [20 + 15 * Math.cos(m / 15), 20 + 15 * Math.sin(m / 15)]);
  assert.ok(level(round.points.cycling).at <= 1, `${round.points.cycling}`);
});
test("a slow page learns as much as a fast one", () => {
  const fine = ride({}, new Map(), 100, 1, () => [10, 10]),
    coarse = ride({}, new Map(), 100, 50, () => [10, 10]);
  assert.ok(Math.abs(fine.points.cycling - coarse.points.cycling) < 0.05);
});
test("a level makes him better at that and at nothing else", () => {
  const points = { cycling: 1e6 };
  assert.ok(grown(points, "cycling", "pace") > 1.2 && grown(points, "cycling", "pace") < 1.5);
  assert.equal(grown(points, "running", "pace"), 1);
});
test("everything he can ride belongs to a skill", () => {
  for (const id of Object.keys(rows)) assert.ok(skillOf(id), id);
});
test("a kind that the game never says teaches nothing, so each kind of ride is a real one", () => {
  for (const { id, deeds } of table.skills)
    for (const { event, kinds } of deeds)
      if (event === "rode") for (const k of kinds ?? []) assert.ok(k === "air" || k in rows, `${id}: ${k}`);
});
test("no skill is about children", () => {
  assert.ok(!JSON.stringify(table).toLowerCase().includes("child"));
});
test("what another window learned stays", () => {
  assert.deepEqual(most({ running: 5, aiming: 1 }, { running: 3, sitting: 9 }), { running: 5, aiming: 1, sitting: 9 });
});
