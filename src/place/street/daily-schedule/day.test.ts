import assert from "node:assert/strict";
import { test } from "node:test";
import { about, type Date3, easter, falls, ordinary, schoolbus } from "./calendar.ts";
import { lit, margins, next } from "./closing-times.ts";
import { crowd, draws, HOMES, wheels } from "./crowd-levels.ts";
import { doorsOf, lingers, useOf } from "./door-traffic.ts";
import { table, USES, type Use } from "./schedule-schema.ts";
import { seated } from "./seating.ts";

const on = (s: string): Date3 => {
    const [year, month, day] = s.split("-").map(Number);
    return { year, month, day };
  },
  text = (d: Date3): string => `${d.year}-${d.month}-${d.day}`;
const mix = (of: Partial<Record<Use, number>>): number[] => USES.map((u) => of[u] ?? 0),
  wednesday = about(on("2026-10-14")),
  flow = [18, 11, 8, 7, 10, 24, 55, 92, 100, 82, 64, 62, 66, 66, 68, 82, 97, 100, 86, 66, 54, 46, 36, 27];

test("the public holidays of Ontario fall on their real days", () => {
  assert.deepEqual(
    [2024, 2025, 2026, 2027].map((y) => text(easter(y))),
    ["2024-3-31", "2025-4-20", "2026-4-5", "2027-3-28"],
  );
  assert.deepEqual(
    table.holidays.map((h) => `${h.name} ${text(falls(h, 2026))}`),
    [
      "New Year 2026-1-1",
      "Family Day 2026-2-16",
      "Good Friday 2026-4-3",
      "Victoria Day 2026-5-18",
      "Canada Day 2026-7-1",
      "Labour Day 2026-9-7",
      "Thanksgiving 2026-10-12",
      "Christmas 2026-12-25",
      "Boxing Day 2026-12-26",
    ],
  );
});
test("school is on ordinary weekdays, not on Christmas Eve, in July, at the weekend or in the March break", () => {
  for (const d of ["2026-10-14", "2026-12-17", "2027-01-05", "2026-09-08", "2027-03-08", "2027-03-22"])
    assert.ok(about(on(d)).school, d);
  for (const d of ["2026-12-24", "2027-01-01", "2026-07-08", "2026-10-17", "2026-10-12", "2027-03-17", "2026-09-04"])
    assert.ok(!about(on(d)).school, d);
});
test("choosing a month gives an ordinary Wednesday that is no holiday", () => {
  for (let m = 1; m <= 12; m += 1) {
    const d = about(ordinary(2026, m));
    assert.equal(d.weekday, 3);
    assert.equal(d.kind, "work");
    assert.equal(d.month, m);
  }
});
test("offices fill in the morning, food places at noon, and the night is quiet except where the bars are", () => {
  const offices = mix({ work: 9000, food: 500 }),
    food = mix({ food: 3000, work: 500 }),
    bars = mix({ night: 3000, food: 2500, home: 400 }),
    at = (m: readonly number[], h: number, d = wednesday): number => crowd(m, d, h);
  assert.ok(at(offices, 8.2) > 0.85 && at(offices, 23) < 0.08 && at(offices, 3) < 0.03);
  assert.ok(at(food, 12.3) > 0.9 && at(food, 12.3) > at(food, 9.5) * 2);
  assert.ok(at(HOMES, 3) < 0.03 && at(HOMES, 17) > 0.9);
  const friday = about(on("2026-10-16")),
    saturday = about(on("2026-10-17"));
  assert.ok(at(bars, 23, friday) > 8 * at(offices, 23, friday), "bars against offices");
  assert.ok(
    at(bars, 1, saturday) > at(bars, 1, friday),
    "the night after Friday is livelier than the night after Thursday",
  );
  assert.ok(at(bars, 4.5, saturday) < 0.05);
});
test("at the weekend and on a holiday the offices rest, and nothing ever goes above 1 or to nothing", () => {
  const all = mix({ work: 100, home: 100, food: 100, night: 100, shop: 100, school: 100, sight: 100, stay: 100 });
  for (const d of ["2026-10-14", "2026-10-17", "2026-10-18", "2026-12-25"])
    for (let h = 0; h < 24; h += 0.5)
      for (const m of [all, HOMES, ...USES.map((u) => mix({ [u]: 5 }))])
        for (const v of [crowd(m, about(on(d)), h), wheels("cars", m, about(on(d)), h, flow)])
          assert.ok(v >= table.floor && v <= 1, `${d} ${h}`);
  assert.ok(draws("work", about(on("2026-10-17")), 9) < 0.15 && draws("shop", about(on("2026-12-25")), 13) < 0.2);
});
test("cars keep their rush hours, and at night they are where the bars are", () => {
  const bars = mix({ night: 3000 }),
    saturday = about(on("2026-10-17"));
  assert.ok(wheels("cars", mix({ work: 10 }), wednesday, 8, flow) > 0.9);
  assert.ok(wheels("cars", bars, saturday, 23, flow) > 1.5 * wheels("cars", mix({ work: 10 }), saturday, 23, flow));
  assert.ok(wheels("cars", HOMES, wednesday, 3, flow) < 0.1);
});
test("shops shut by the clock: a bank before a cafe, a cafe before a restaurant, the hotel never", () => {
  const open = (d: string, h: number): string[] => {
    const m = margins(about(on(d)), h);
    return table.rooms.filter((r) => m[r.room] > 0).map((r) => r.name);
  };
  assert.deepEqual(open("2026-10-14", 3), ["lobby"]);
  assert.deepEqual(open("2026-10-14", 18.2), [
    "office",
    "cafe",
    "restaurant",
    "clothes",
    "grocery",
    "salon",
    "books",
    "lobby",
  ]);
  assert.deepEqual(open("2026-10-14", 22.5), ["restaurant", "lobby"]);
  assert.deepEqual(open("2026-10-17", 1), ["restaurant", "lobby"]);
  assert.deepEqual(open("2026-10-14", 1), ["lobby"]);
  assert.deepEqual(open("2026-12-25", 13), ["cafe", "restaurant", "lobby"]);
  assert.ok(!open("2026-12-24", 18).includes("clothes") && open("2026-12-23", 18).includes("clothes"));
});
test("offices go dark after seven with a few left on, homes light up instead", () => {
  const [day, home] = lit(wednesday, 10),
    [late, supper] = lit(wednesday, 20),
    [deep] = lit(wednesday, 3);
  assert.ok(day === 1 && late < 0.25 && late > 0.1 && deep > 0.02 && deep < 0.08 && supper > 0.8 && home < 0.3);
});
test("a school bus drives on a school morning and afternoon, never today", () => {
  const term = about(on("2026-12-17")),
    eve = about(on("2026-12-24"));
  assert.deepEqual(
    [3, 8, 12, 15, 20].map((h) => schoolbus(term, h) > 0),
    [false, true, false, true, false],
  );
  for (let h = 0; h < 24; h += 1) assert.equal(schoolbus(eve, h), 0);
});
test("groups stand on the pavement before a house, not inside it, more before a wide front, and in two rows before a bar", () => {
  const front = (long: number, sort: string, name = "x") => doorsOf([[0, 0, long, 0, 0, 8, name, sort]]);
  assert.deepEqual(
    [
      front(10, "food_and_drink/restaurant"),
      front(2, "food_and_drink/restaurant"),
      front(10, "food_and_drink/bar"),
      front(10, "shopping/bookstore"),
    ].map((d) => d.length),
    [4, 1, 8, 0],
  );
  assert.ok(
    front(10, "food_and_drink/bar").every(
      (d) => d.y < -1 && d.x > 0 && d.x < 10 && Math.abs(Math.sin(d.face) + 1) < 1e-9,
    ),
    "a wall that runs east has its street in the south",
  );
  assert.deepEqual(
    [
      "food_and_drink/bar",
      "arts_and_entertainment/dance_club",
      "food_and_drink/smoothie_juice_bar",
      "food_and_drink/restaurant",
      "lodging/hotel",
    ].map(useOf),
    ["night", "night", "food", "food", null],
  );
});
test("a few houses are well liked and most are not, always the same ones", () => {
  const liked = Array.from(
      { length: 400 },
      (_, k) => doorsOf([[0, 0, 2, 0, 0, 8, `House ${k}`, "food_and_drink/bar"]])[0].fame,
    ),
    many = liked.filter((f) => f > 0.5).length;
  assert.ok(Math.min(...liked) > 0 && Math.max(...liked) <= 1 && many > 40 && many < 130, `${many} of 400`);
  assert.equal(doorsOf([[5, 5, 9, 5, 0, 8, "House 7", "food_and_drink/bar"]])[0].fame, liked[7]);
});
test("people linger before bars at night and before restaurants at noon, fewer in the cold", () => {
  const friday = about(on("2026-06-12"));
  assert.ok(
    lingers("night", friday, 22, 0) > 0.8 &&
      lingers("night", friday, 10, 0) < 0.05 &&
      lingers("food", friday, 12.4, 0) > 0.6 &&
      lingers("night", friday, 22, 1) < 0.5,
  );
});
test("people on a terrace face their table, and nobody changes the chair when more come", () => {
  const tables = Array.from({ length: 200 }, (_, k) => ({ x: k * 7.3, y: k * 3.1, face: k * 0.7, seed: k * 31 })),
    few = seated(tables, 0.3),
    many = seated(tables, 0.8),
    at = (s: { x: number; y: number }): string => `${s.x.toFixed(2)} ${s.y.toFixed(2)}`,
    places = new Set(many.map(at));
  assert.ok(
    few.length > 60 && many.length > few.length * 2 && few.every((s) => places.has(at(s))),
    `${few.length} then ${many.length}`,
  );
  for (const s of many)
    assert.ok(
      tables.some((t) => Math.hypot(s.x + Math.cos(s.face) * 0.6 - t.x, s.y + Math.sin(s.face) * 0.6 - t.y) < 1e-6),
    );
  assert.equal(seated(tables, 0).length, 0);
});
test("a shut door knows when it opens again: later today, tomorrow, or after a day off", () => {
  const row = (name: string) => table.rooms.find((r) => r.name === name)!,
    at = (name: string, d: string, h: number) => next(row(name), about(on(d)), h);
  assert.deepEqual(at("restaurant", "2026-10-14", 9.6), { days: 0, hour: 11 });
  assert.deepEqual(at("restaurant", "2026-10-14", 23.75), { days: 1, hour: 11 });
  assert.deepEqual(at("bank", "2026-10-17", 16), { days: 2, hour: 9.5 });
});
