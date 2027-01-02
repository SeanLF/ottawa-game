import assert from "node:assert/strict";
import { test } from "node:test";
import { about } from "./calendar.ts";
import { later, margin, waitSays } from "./closing-times.ts";
import { table } from "./schedule-schema.ts";

test("a shut door says what time it is and when it opens", () => {
  assert.equal(waitSays({ days: 0, hour: 11 }, 2.24), "It's 2:14. Wait until it opens at 11:00");
  assert.equal(waitSays({ days: 1, hour: 9.5 }, 21), "It's 21:00. Wait until it opens tomorrow at 9:30");
  assert.equal(waitSays({ days: 3, hour: 10 }, 12), "It's 12:00. Wait 3 days until it opens at 10:00");
});
test("a shop is shut at 3:00 and open at noon", () => {
  const shop = table.rooms.find((r) => r.name === "cafe"),
    day = about({ year: 2026, month: 10, day: 14 });
  assert.ok(shop);
  assert.ok(margin(shop, day, 3) < 0);
  assert.ok(margin(shop, day, 12) > 0);
});
test("a film ends after midnight on the next day, and whoever sleeps wakes up at the next morning", () => {
  assert.deepEqual(
    [later(20, { hours: 2 }), later(23, { hours: 2.5 })],
    [
      { days: 0, hour: 22 },
      { days: 1, hour: 1.5 },
    ],
  );
  assert.deepEqual(
    [later(22, { until: 7.5 }), later(2, { until: 7.5 }), later(7.5, { until: 7.5 })],
    [
      { days: 1, hour: 7.5 },
      { days: 0, hour: 7.5 },
      { days: 1, hour: 7.5 },
    ],
  );
});
