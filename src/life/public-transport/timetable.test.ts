import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import rules from "./rules.json" with { type: "json" };
import { fits, fresh, keep, type Pace } from "./schedule-keeping.ts";
import { at, nearest, open, type Raw, running, spot, stay, type Timetable, when } from "./timetable.ts";

const corner: Raw = {
  day: "2026-12-24",
  like: "2026-12-24",
  note: "",
  routes: ["11"],
  signs: ["Bayshore"],
  stops: [
    [0, 3, "A", "1"],
    [200, 3, "B", "2"],
    [203, 150, "C", "3"],
  ],
  paths: [{ at: [0, 0, 1000, 0, 900, 0, 70, 30, 30, 70, 0, 900, 0, 1000], up: [], under: [] }],
  runs: [[0, 0, 0, 0, 0, 1, 1500, 2, 2300]],
  trips: [[0, 0, 77, 30000, 45, 70]],
};
const real = (): Timetable | null => {
  const home = new URL("../../../builder/cache/", import.meta.url);
  if (!existsSync(home)) return null;
  const file = readdirSync(home)
    .filter((f) => f.startsWith("buses4_"))
    .sort()
    .at(-1);
  return file ? open(JSON.parse(readFileSync(new URL(file, home), "utf8"))) : null;
};
const books = [
  ["a corner", open(corner)],
  ["the real day", real()],
] as const;

for (const [name, book] of books)
  test(`${name}: at each timetable time the bus stands at that stop`, { skip: !book }, () => {
    for (const trip of book!.trips.filter((_, k) => k % 7 === 0)) {
      const path = book!.path(trip.path);
      trip.times.forEach((t, k) => {
        const now = at(trip, path, t);
        assert.ok(Math.abs(now.s - trip.dist[k]) < 0.01 && now.v === 0 && now.stop === k, `trip ${trip.id} stop ${k}`);
      });
    }
  });
for (const [name, book] of books)
  test(`${name}: a bus only goes forward, without a jump, at a speed a bus can do`, { skip: !book }, () => {
    for (const trip of book!.trips.filter((_, k) => k % 29 === 0)) {
      const path = book!.path(trip.path);
      let last = at(trip, path, trip.from);
      for (let t = trip.from; t <= trip.to; t += 0.25) {
        const now = at(trip, path, t),
          step = now.s - last.s;
        assert.ok(step >= -1e-6 && step < 20 * 0.25, `trip ${trip.id} at ${t}: ${step} m`);
        last = now;
      }
    }
  });
test("the doors are open only while the bus stands", () => {
  const book = open(corner),
    [trip] = book.trips,
    path = book.path(0);
  let opened = 0;
  for (let t = trip.from; t < trip.to; t += 0.1) {
    const now = at(trip, path, t);
    if (now.door > 0) {
      opened = Math.max(opened, now.door);
      assert.equal(now.v, 0);
    }
  }
  assert.equal(opened, 1);
  assert.equal(at(trip, path, trip.times[1] + stay(trip, 1)).door, 0);
});
test("a bus slows for a corner", () => {
  const book = open(corner),
    [trip] = book.trips,
    path = book.path(0),
    speed = (s: number) => at(trip, path, when(trip, path, s)).v;
  assert.ok(speed(195) < speed(270) * 0.75, `${speed(195)} ${speed(270)}`);
});
test("a place on the road gives back its timetable time", () => {
  const book = open(corner),
    [trip] = book.trips,
    path = book.path(0);
  for (const t of [30020, 30035, 30080, 30100]) {
    const { s, v } = at(trip, path, t);
    if (v > 0.5) assert.ok(Math.abs(when(trip, path, s) - t) < 0.1, `${t} ${when(trip, path, s)}`);
    const p = spot(path, s);
    assert.ok(Math.abs(nearest(path, p.x, p.y).s - s) < 0.01);
  }
});
test("at 03:00 only the night buses run", { skip: !books[1][1] }, () => {
  const book = books[1][1]!,
    out = (h: number) => running(book.trips, h * 3600),
    names = new Set(out(3).map((r) => book.routes[r.route]));
  assert.ok(
    out(3).length < 12 && out(8.5).length > 25,
    `${out(3).length} at three, ${out(8.5).length} at half past eight`,
  );
  for (const day of ["6", "7", "10", "11", "12", "14", "18", "85"]) assert.ok(!names.has(day), `${day} runs at 03:00`);
});

const drive = (from: Pace, seconds: number, more: (t: number, now: Pace) => { gap?: number; goal?: number }, v = 9) => {
  let now = from;
  const all = [now];
  for (let t = 0; t < seconds; t += 1 / 60) {
    now = keep(now, v, 1 / 60, more(t, now));
    all.push(now);
  }
  return all;
};
test("a bus on time with a clear road keeps its timetable", () => {
  assert.ok(drive({ late: 0, rate: 1 }, 60, () => ({})).every((p) => Math.abs(p.late) < 1e-9 && p.rate === 1));
});
test("a bus stops short of what stands ahead, waits, and makes the time good", () => {
  let gap = 30;
  const all = drive({ late: 0, rate: 1 }, 20, (_, now) => {
      gap -= (now.rate * 9) / 60;
      return { gap };
    }),
    end = all.at(-1)!;
  assert.ok(gap > 0.5 && gap < 5 && end.rate < 0.02, `${gap} m left, rate ${end.rate}`);
  assert.ok(end.late > 12);
  const later = drive(end, 120, () => ({}));
  assert.ok(Math.abs(later.at(-1)!.late) < 0.5 && later.every((p) => p.rate <= rules.ride.catch + 1e-9));
});
test("a live report changes how fast the bus runs, never where it is", () => {
  for (const goal of [40, -40]) {
    const all = drive({ late: 0, rate: 1 }, 240, () => ({ goal }));
    assert.ok(Math.abs(all.at(-1)!.late - goal) < 1, `${goal}: ${all.at(-1)!.late}`);
    for (let k = 1; k < all.length; k += 1) assert.ok(Math.abs(all[k].late - all[k - 1].late) < 0.05);
  }
});
test("a report counts for three minutes and only when it can be true", () => {
  assert.ok(fresh(1000, 1179) && !fresh(1000, 1180));
  assert.ok(fits(600) && fits(-60) && !fits(7200) && !fits(-900));
});
test("nearest gives the same place and offset without building an object for each piece", () => {
  const plain = ({ at, far }: { at: Float64Array; far: Float64Array }, x: number, y: number) => {
    let best = { s: 0, off: Infinity };
    for (let k = 1; k < far.length; k += 1) {
      const ax = at[k * 2 - 2],
        ay = at[k * 2 - 1],
        ux = at[k * 2] - ax,
        uy = at[k * 2 + 1] - ay,
        l = ux * ux + uy * uy || 1,
        t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / l)),
        off = Math.hypot(x - ax - ux * t, y - ay - uy * t);
      if (off < best.off) best = { s: far[k - 1] + (far[k] - far[k - 1]) * t, off };
    }
    return best;
  };
  const path = open(corner).path(0);
  let seed = 424242;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  for (let n = 0; n < 2000; n += 1) {
    const x = rnd() * 1400 - 100,
      y = rnd() * 1400 - 100;
    assert.deepEqual(nearest(path, x, y), plain(path, x, y));
  }
});
