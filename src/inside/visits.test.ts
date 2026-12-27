import assert from "node:assert/strict";
import { test } from "node:test";
import { HALLS } from "./halls.ts";
import { opensFor, turnedAway, type When } from "./visits.ts";

const h = HALLS.find((one) => one.id === "rideau") as (typeof HALLS)[number],
  at = (month: number, day: number, hour: number, more: Partial<When> = {}): string | null =>
    turnedAway(h, { style: "today", month, day, hour, always: false, ...more });
test("a house with visiting hours is open in them, and says them when it is shut", () => {
  assert.equal(at(7, 15, 12), null);
  assert.match(at(7, 15, 9.9) ?? "", /10 a\.m\. to 4 p\.m\./);
  assert.match(at(12, 25, 15) ?? "", /10 a\.m\. to 3 p\.m\./);
});
test("every day of the year belongs to one season", () => {
  for (let month = 1; month <= 12; month += 1)
    for (let day = 1; day <= 31; day += 1) {
      assert.equal(at(month, day, 12), null, `${month}-${day}`);
      assert.ok(at(month, day, 20), `${month}-${day}`);
    }
});
test("in a city that never sleeps it is always open, and in one without visits it says so", () => {
  assert.equal(at(1, 5, 3, { style: "cyberpunk", always: true }), null);
  assert.ok(at(7, 15, 12, { style: "old" }));
  assert.ok(at(7, 15, 12, { style: "solarpunk" }));
});
test("a house without visiting hours turns nobody away", () => {
  for (const one of HALLS)
    if (!one.visits) assert.equal(turnedAway(one, { style: "today", month: 1, day: 1, hour: 3, always: false }), null);
});
test("before the first tour he waits until it, after the last one until tomorrow, and out of season there is nothing to wait for", () => {
  const h = {
      cities: ["today"],
      visits: { seasons: [{ from: [5, 3], to: [10, 30], hours: [10, 16], says: "x" }], away: {} },
    } as unknown as Parameters<typeof opensFor>[0],
    at = (month: number, hour: number, style = "today") =>
      opensFor(h, { style, month, day: 10, hour, always: false } as Parameters<typeof opensFor>[1]);
  assert.deepEqual(
    [at(7, 8), at(7, 17), at(12, 12), at(7, 8, "old")],
    [{ days: 0, hour: 10 }, { days: 1, hour: 10 }, null, null],
  );
});
