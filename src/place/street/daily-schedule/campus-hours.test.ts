import assert from "node:assert/strict";
import { test } from "node:test";
import { fits, ROWS } from "../../../life/people/habits.ts";
import { about, ordinary } from "./calendar.ts";
import { changing, onCampus, pull, students } from "./campus-hours.ts";
import { table } from "./schedule-schema.ts";

const on = (s: string) => {
  const [year, month, day] = s.split("-").map(Number);
  return about({ year, month, day });
};
test("a campus is full on days of lectures and left to its houses in reading weeks, at Christmas, in summer and at the weekend", () => {
  for (const d of ["2026-10-14", "2026-09-16", "2027-01-20", "2027-04-07"]) assert.ok(pull(on(d), 11) >= 1, d);
  for (const d of ["2026-10-28", "2027-02-17", "2026-12-25", "2026-07-08", "2026-10-17", "2026-10-12"])
    assert.equal(pull(on(d), 11), 0, d);
});
test("the streams swell in the ten minutes before a lecture begins, and not in between", () => {
  assert.deepEqual([9.6, 9.9, 10.2, 10.4, 18.4].map(changing), [false, true, false, true, false]);
  assert.ok(pull(on("2026-10-14"), 9.9) > 2 * pull(on("2026-10-14"), 9.6));
  assert.ok(pull(on("2026-10-14"), 3) < 0.05);
});
test("choosing a month never lands in a reading week", () => {
  for (let year = 2025; year < 2032; year += 1)
    for (const month of [2, 10]) assert.ok(pull(about(ordinary(year, month)), 11) >= 1, `${year} ${month}`);
});
test("Tabaret lawn is campus, Elgin Street is not, and most people there are students at eleven", () => {
  assert.ok(onCampus(800, 480) && !onCampus(420, -560));
  assert.ok(students(on("2026-10-14"), 11) > 0.8 && students(on("2026-07-08"), 11) < 0.5);
});
test("students have habits at every hour and in every weather, and nobody else has theirs", () => {
  for (let hour = 0; hour < 24; hour += 1)
    for (const chill of [0, 1])
      for (const stand of [true, false])
        assert.ok(
          ROWS.some((r) => (r.stand ?? false) === stand && fits(r, { hour, chill, rain: 1, of: "students" })),
          `${hour} ${chill} ${stand}`,
        );
  assert.ok(
    ROWS.filter((r) => fits(r, { hour: 11, chill: 0, rain: 0 })).every((r) => !r.of) &&
      table.campus.grounds.length === 2,
  );
});
