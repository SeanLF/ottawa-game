import assert from "node:assert/strict";
import { test } from "node:test";
import { spot } from "../../../life/public-transport/timetable.ts";
import { guide, type Led, ledAt, TAKES, unled } from "./led-horse.ts";
import { linesOf, roundOf, whereAt } from "./rail-line.ts";
import { lines } from "./street.ts";
import rules from "./trams.json" with { type: "json" };

const { team } = rules.horse.car,
  at = (t: number): Led => ledAt(t, { x: 0, z: 0, turn: 0, v: 0 });
test("the pair starts at the pole of one end and ends at the pole of the other, facing away from the car", () => {
  const [a, b] = [at(0), at(TAKES)];
  assert.ok(Math.abs(a.x) < 0.01 && Math.abs(a.z - team) < 0.01 && Math.abs(a.turn) < 0.1);
  assert.ok(Math.abs(b.x) < 0.01 && Math.abs(b.z + team) < 0.01 && Math.abs(Math.cos(b.turn) + 1) < 0.01);
  assert.deepEqual([a.v, b.v], [0, 0]);
});
test("it never walks through the car, never jumps, and is round before the car leaves", () => {
  let was = at(0);
  for (let t = 0; t <= TAKES; t += 0.1) {
    const p = at(t);
    assert.ok(Math.abs(p.z) > 3.4 || p.x < -1.9, `${t}: ${p.x} ${p.z}`);
    assert.ok(Math.hypot(p.x - was.x, p.z - was.z) < 0.2);
    was = p;
  }
  assert.ok(TAKES < rules.horse.rest - 8);
});
test("over a whole round, both ends with it, the horses keep to their pace and never come under the car", () => {
  const [car] = linesOf(
      lines.filter((l) => l.by === "horse"),
      undefined,
      rules.horse,
    ).cars,
    p = unled(),
    dt = 1 / 20;
  let was: { x: number; y: number } | null = null,
    stop = 0;
  for (let t = car.first + 60; t < car.first + 60 + car.lap; t += dt) {
    const trip = roundOf(car, t);
    assert.ok(trip);
    const now = whereAt(car, trip, t),
      { x, y } = spot(car.path, now.s);
    if (now.stop >= 0 && stop < 0) p.since = 0;
    stop = now.stop;
    guide(p, { path: car.path, now, turns: car.turns }, { x, y, v: now.v }, dt);
    if (was) assert.ok(Math.hypot(p.x - was.x, p.y - was.y) < 0.25, `${t}`);
    assert.ok(Math.hypot(p.x - x, p.y - y) > 2.5, `${t}`);
    was = { x: p.x, y: p.y };
  }
});
