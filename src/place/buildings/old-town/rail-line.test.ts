import assert from "node:assert/strict";
import { test } from "node:test";
import { spot } from "../../../life/public-transport/timetable.ts";
import { haltsOf, linesOf, loopOf, meeting, raised, roundOf, whereAt } from "./rail-line.ts";
import { lines } from "./street.ts";
import rules from "./trams.json" with { type: "json" };

const sorts = (["electric", "horse"] as const).map((by) => ({
    by,
    ...linesOf(
      lines.filter((l) => l.by === by),
      undefined,
      rules[by],
    ),
  })),
  all = sorts.flatMap(({ cars }) => cars);
test("every way comes back to where it began, and turns on the track it came on", () => {
  for (const { line } of lines) {
    const { at, turns, far } = loopOf(line),
      last = at.length - 1;
    assert.ok(Math.hypot(at[0][0] - at[last][0], at[0][1] - at[last][1]) < 0.01);
    assert.ok(far[turns + 1] - far[turns] < 3);
    assert.deepEqual(
      [haltsOf({ far, turns }).at(0), haltsOf({ far, turns }).at(-1), haltsOf({ far, turns }).includes(turns)],
      [0, last, true],
    );
  }
});
test("a car never jumps, not even from one round to the next, and never flies", () => {
  for (const car of all) {
    let was: { x: number; y: number } | null = null;
    for (let t = car.first; t < car.first + car.lap * 2.2; t += 0.5) {
      const trip = roundOf(car, t);
      assert.ok(trip);
      const { x, y } = spot(car.path, whereAt(car, trip, t).s);
      if (was) assert.ok(Math.hypot(x - was.x, y - was.y) < 0.5 * 9, `line ${car.line} at ${t}`);
      was = { x, y };
    }
  }
});
test("by night no car is out, and by day each line has at least two", () => {
  for (const car of all) assert.equal(roundOf(car, 3 * 3600), null);
  for (const { cars, book } of sorts) {
    for (const l of book.routes.keys())
      assert.ok(cars.filter((c) => c.line === l && roundOf(c, 12 * 3600)).length >= 2);
    assert.ok(book.trips.length < 4000);
  }
});
test("a tram that halts, or rests at an end of its line, leaves every junction free", () => {
  const street = (a: number, b: number, ...at: number[]): number[] => [a, b, 1, 1, 9, 50, 2, 0, 0, ...at],
    crossings = Array.from({ length: 16 }, (_, k) => k * 95),
    ways = crossings.flatMap((x, k) => [street(k, k + 1, x, 0, x + 95, 0), street(k, 100 + k, x, 0, x, 80)]),
    meets = meeting({
      ways,
      trim: Object.assign(
        new Array<number>(200).fill(0),
        crossings.map(() => 14),
      ),
      lights: [[700, 4, 24, 0]],
    });
  assert.deepEqual([meets(95, 5), meets(47, 0), meets(715, 0)], [true, false, true]);
  for (const [by, front, rear] of [
    ["electric", 4.3, -4.3],
    ["horse", 6.7, -3.3],
  ] as const) {
    const {
        cars: [car],
      } = linesOf(
        [
          {
            name: "",
            line: [
              [0, 0],
              [1400, 0],
            ],
          },
        ],
        undefined,
        rules[by],
        { front, rear, meets },
      ),
      { dist } = car.trips[0];
    assert.ok(dist.length > 8);
    for (const s of dist) {
      const { x, y, dx, dy } = spot(car.path, s);
      for (let d = rear; d <= front; d += 0.5) assert.ok(!meets(x + dx * d, y + dy * d), `${by} at ${x.toFixed(0)}`);
    }
    for (let k = 1; k < dist.length; k += 1) assert.ok(dist[k] - dist[k - 1] > 40);
  }
});
test("a street on a bridge is up there, a street under a bridge is not", () => {
  const way = (up: number, ...at: number[]): number[] => [0, 1, 1, 1, 9, 50, 2, up, 0, ...at],
    over = raised([way(0, -200, 0, -50, 0), way(1, -50, 0, 50, 0), way(0, 50, 0, 200, 0), way(1, 120, -90, 120, 90)]);
  assert.deepEqual(
    [over(0, 1.7, 1, 0), over(0, -1.7, -1, 0), over(-120, 1.7, 1, 0), over(120, 1.7, 1, 0)],
    [true, true, false, false],
  );
});
