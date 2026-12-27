import assert from "node:assert/strict";
import { test } from "node:test";
import { type Curves, type Feet, FIRM, LOOSE, planted } from "./turns.ts";

const even = Array.from({ length: 25 }, (_, k) => k / 24),
  curves: Curves = { left: even, right: even },
  DT = 1 / 120,
  wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Where his feet point in every picture while he looks as `goal` says. */
const stood = (goal: (t: number) => number, seconds: number, loose = LOOSE): Feet[] => {
  const all: Feet[] = [];
  let now: Feet = { faces: 0, turn: null };
  for (let t = 0; t < seconds; t += DT) {
    now = planted(now, goal(t), loose, true, curves, DT);
    all.push(now);
  }
  return all;
};
test("he glances aside without moving his feet", () => {
  for (const { faces, turn } of stood(() => 0.8, 2)) {
    assert.equal(faces, 0);
    assert.equal(turn, null);
  }
});
test("further aside he steps round, to the side he looks to, and ends where he looks", () => {
  for (const goal of [1.2, -1.2, 2.4, -2.4]) {
    const all = stood(() => goal, 3),
      sides = new Set(all.flatMap(({ turn }) => (turn ? [turn.side] : [])));
    assert.deepEqual([...sides], [goal > 0 ? "left" : "right"]);
    assert.ok(Math.abs((all.at(-1) as Feet).faces - goal) < 1e-6, String(goal));
  }
});
test("if he looks on while he turns, his feet end there too", () => {
  const all = stood((t) => Math.min(2, t * 3), 3);
  assert.ok(Math.abs((all.at(-1) as Feet).faces - 2) < 0.9);
  assert.equal((all.at(-1) as Feet).turn, null);
});
test("his feet never jump and never stay further behind than he can twist, however fast he looks round", () => {
  for (const speed of [1, 4, 9, -12]) {
    let was = 0;
    stood((t) => speed * t, 4).forEach(({ faces }, k) => {
      assert.ok(Math.abs(wrap(faces - was)) < Math.abs(speed) * DT * 3 + 0.12, `${speed}: ${wrap(faces - was)}`);
      assert.ok(Math.abs(wrap(speed * k * DT - faces)) <= LOOSE.most + 1e-6);
      was = faces;
    });
  }
});
test("with a bat in his hands he follows sooner", () =>
  assert.ok(Math.abs((stood(() => 0.5, 3, FIRM).at(-1) as Feet).faces - 0.5) < 1e-6));
test("while he comes to rest he does not step", () =>
  assert.equal(planted({ faces: 0, turn: null }, 1.5, LOOSE, false, curves, DT).turn, null));
