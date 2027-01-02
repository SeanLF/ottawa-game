import assert from "node:assert/strict";
import { test } from "node:test";
import { away, eating, serves } from "./court.ts";
import { fill, hall, type Piece, type Put } from "./furnish.ts";
import { guests, seatsOf } from "./guests.ts";
import { eats } from "./hours.ts";
import { whole } from "./mall.ts";
import { on, type Plan, type Point, type Segment, type Story } from "./plan.ts";
import { dreamed } from "./solarpunk-plan.ts";

const CITY = process.env.CITY ?? "http://127.0.0.1:8318",
  up = await fetch(`${CITY}/frame`).then(
    (r) => r.ok,
    () => false,
  ),
  skip = up ? false : "the data server is away";
const ask = async <T>(path: string): Promise<T> => (await fetch(CITY + path)).json() as Promise<T>;
const both = async (): Promise<[string, Plan, boolean][]> => {
  const plan = whole(await ask<Plan>("/indoor"));
  return [
    ["today", plan, false],
    ["solarpunk", dreamed(plan), true],
  ];
};
let built: ReturnType<typeof both> | undefined;
const cities = (): ReturnType<typeof both> => {
  built ??= both();
  return built;
};
const list = async () =>
  (await Promise.all(["index", "winter", "court"].map((f) => ask<Piece[]>(`/models/shop/${f}.json`)))).flat();

const corners = (p: Put): Point[] => {
  const c = Math.cos(p.turn),
    q = Math.sin(p.turn);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j]): Point => [p.x - (q * i * p.w) / 2 + (c * j * p.d) / 2, p.y + (c * i * p.w) / 2 + (q * j * p.d) / 2]);
};
const parted = (a: Point[], b: Point[]): boolean =>
  [a, b].some((r) =>
    r.some(([x, y], k) => {
      const [u, v] = r[(k + 1) % 4],
        side = ([p, q]: Point): number => (u - x) * (q - y) - (v - y) * (p - x),
        own = Math.sign(side(r[(k + 2) % 4]));
      return (r === a ? b : a).every((p) => side(p) * own < 1e-6);
    }),
  );
const near = ([ax, ay, bx, by]: Segment, x: number, y: number): number => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};

test("the food court seats 250 to 350, at tables for two and four, long ones, booths and counters, and nothing stands in anything", {
  skip,
}, async () => {
  for (const [city, plan, garden] of await cities())
    for (const s of plan.stories.filter((one) => one.court)) {
      const puts = eating(s, garden),
        seats = seatsOf(puts),
        kinds = new Set(puts.map((p) => p.id.replace("_garden", "")));
      assert.ok(seats.length >= 250 && seats.length <= 350, `${city}: ${seats.length} seats`);
      for (const id of ["duo", "long_table", "booth", "perch", "returns", "highchair", "divider", "tree"])
        assert.ok(kinds.has(id), `${city}: no ${id}`);
      for (const p of puts)
        assert.ok(
          corners(p).every(([x, y]) => on(s.plates, x, y) && !s.rooms.some((r) => on(r.floor, x, y))),
          `${city}: ${p.id} at ${p.x}, ${p.y}`,
        );
      puts.forEach((p, k) =>
        puts
          .slice(k + 1)
          .forEach((o) =>
            assert.ok(
              parted(corners(p), corners(o)),
              `${city}: ${p.id} in ${o.id} at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}`,
            ),
          ),
      );
    }
});
test("a way of two and a half metres leads past the food court to every shop, door and escalator of its floor", {
  skip,
}, async () => {
  const pieces = await list(),
    HALF = 1.25,
    STEP = 0.5;
  for (const [city, plan, garden] of await cities())
    for (const s of plan.stories.filter((one) => one.court)) {
      const hard = [...s.walls, ...s.rails, ...s.rooms.flatMap((r) => r.front)],
        items = hall(s, pieces, plan).filter((p) => away(s, p.x, p.y) <= 6),
        key = (x: number, y: number): string => `${Math.round(x / STEP)},${Math.round(y / STEP)}`,
        wide = (x: number, y: number): boolean =>
          on(s.plates, x, y) &&
          away(s, x, y) >= HALF &&
          hard.every((w) => near(w, x, y) >= HALF) &&
          items.every((p) => Math.hypot(p.x - x, p.y - y) >= p.r + HALF);
      assert.equal(eating(s, garden).length, s.court?.settings.length);
      const lines = s.ways.flatMap((w) =>
        Array.from(
          { length: (w.length - 6) / 2 },
          (_, k): Segment => [w[4 + k * 2], w[5 + k * 2], w[6 + k * 2], w[7 + k * 2]],
        ),
      );
      for (const [ax, ay, bx, by] of lines)
        for (let u = 0; u <= 1; u += 0.02)
          assert.ok(away(s, ax + (bx - ax) * u, ay + (by - ay) * u) >= HALF, `${city}: a table on a walkway`);
      const start = lines
          .map(([x, y]): Point => [Math.round(x / STEP) * STEP, Math.round(y / STEP) * STEP])
          .find(([x, y]) => away(s, x, y) < 30 && wide(x, y)) as Point,
        seen = new Map([[key(...start), start]]);
      for (const [x, y] of seen.values())
        for (const [i, j] of [
          [STEP, 0],
          [-STEP, 0],
          [0, STEP],
          [0, -STEP],
        ]) {
          const k = key(x + i, y + j);
          if (!seen.has(k) && wide(x + i, y + j)) seen.set(k, [x + i, y + j]);
        }
      const got = [...seen.values()],
        goals: [string, Point][] = [
          ...s.rooms.flatMap((r): [string, Point][] =>
            r.door && !r.shut ? [[r.name || r.kind, [(r.door[0] + r.door[2]) / 2, (r.door[1] + r.door[3]) / 2]]] : [],
          ),
          ...plan.ramps
            .filter((r) => r.levels.includes(s.level))
            .map((r): [string, Point] => [
              "an escalator",
              r.levels[0] === s.level ? (r.low as Point) : (r.high as Point),
            ]),
        ];
      for (const [name, [x, y]] of goals)
        if (away(s, x, y) < 14)
          assert.ok(
            got.some(([a, b]) => Math.hypot(a - x, b - y) < HALF + 1),
            `${city}: no way to ${name}`,
          );
    }
});
test("few eat in the morning, most at noon and in the evening", { skip }, async () => {
  assert.ok(eats(9, 6) < 0.2 && eats(12.5, 6) > 0.75 && eats(18.5, 6) > 0.7 && eats(15, 6) < 0.5);
  const [[, plan]] = await cities(),
    s = plan.stories.find((one) => one.court) as Story,
    puts = eating(s, false),
    sat = guests({ ...s, rooms: [] }, puts, plan);
  assert.ok(sat.every((g) => g.eats && g.act === "sit"));
  assert.ok(sat.length > 120 && sat.length < seatsOf(puts).length * 0.75, `${sat.length} of ${seatsOf(puts).length}`);
});
test("every open food stall has a counter, a menu, a kitchen and somebody who serves", { skip }, async () => {
  const pieces = await list();
  for (const [city, plan] of await cities())
    for (const s of plan.stories)
      s.rooms.forEach((r, k) => {
        if (!serves(r) || !r.door || r.area < 40) return;
        const puts = fill(r, s.floor, pieces, k + 1 + s.level * 400),
          name = `${city}, ${r.name} on level ${s.level}, ${Math.round(r.area)} m2: ${puts.map((p) => p.id).join(" ")}`;
        for (const id of ["counter_", "menu"])
          assert.ok(
            puts.some((p) => p.id.startsWith(id)),
            `${name} lacks ${id}`,
          );
        assert.ok(
          puts.some((p) => p.id === "cookline" || p.id === "fridge"),
          `${name} lacks a kitchen`,
        );
        assert.ok(
          guests({ ...s, rooms: [r] }, puts, plan).some((g) => g.always && on(r.floor, g.x, g.y)),
          `${name} has nobody behind the counter`,
        );
      });
});
test("nothing stands above another thing of the same height in a food stall", { skip }, async () => {
  const pieces = await list();
  for (const [city, plan] of await cities())
    for (const s of plan.stories)
      s.rooms.filter(serves).forEach((r) => {
        const puts = fill(r, s.floor, pieces, 5).filter((p) => p.id.startsWith("counter_"));
        puts.forEach((p, k) =>
          puts.slice(k + 1).forEach((o) => assert.ok(Math.hypot(p.x - o.x, p.y - o.y) > 1.7, `${city}, ${r.name}`)),
        );
      });
});
test("a hall without food has no eating hall", { skip }, async () => {
  for (const [, plan] of await cities())
    for (const s of plan.stories) if (s.level !== 1) assert.equal(away(s, 0, 0), 99);
});
