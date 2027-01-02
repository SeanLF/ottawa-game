import assert from "node:assert/strict";
import { test } from "node:test";
import levels from "../../../base/quality/levels.json" with { type: "json" };
import { about, move } from "./calendar.ts";
import rows from "./headcounts.json" with { type: "json" };
import { howManyHereNow, PLACES } from "./headcounts.ts";

const wednesday = about({ year: 2026, month: 7, day: 15 }),
  saturday = about(move(wednesday, 3)),
  sunday = about(move(wednesday, 4)),
  tuesday = about(move(wednesday, -1));

test("an office street on Wednesday at 12:30 has more people than on Sunday at 12:30", () => {
  assert.equal(wednesday.weekday, 3);
  assert.ok(howManyHereNow("office", wednesday, 12.5, "high") > howManyHereNow("office", sunday, 12.5, "high"));
});

test("a market on Saturday at 20:00 has more people than on Tuesday at 10:00", () => {
  assert.ok(howManyHereNow("market", saturday, 20, "high") > howManyHereNow("market", tuesday, 10, "high"));
});

test("every place is quiet at 4:00, below a fifth of its own peak", () => {
  for (const place of PLACES)
    for (const day of [wednesday, saturday, sunday]) {
      const peak = Math.max(...Array.from({ length: 24 }, (_, hour) => howManyHereNow(place, day, hour, "high")));
      assert.ok(howManyHereNow(place, day, 4, "high") < peak * 0.2, `${place} ${day.kind}`);
    }
});

test("the detail levels keep their order for people and traffic", () => {
  const order = ["least", "low", "medium", "high"] as const;
  for (let k = 1; k < order.length; k += 1) {
    assert.ok(levels[order[k]].people > levels[order[k - 1]].people);
    assert.ok(levels[order[k]].traffic > levels[order[k - 1]].traffic);
    assert.ok(
      howManyHereNow("office", wednesday, 12.5, order[k]) > howManyHereNow("office", wednesday, 12.5, order[k - 1]),
    );
  }
});
test("every place has 24 hours of each kind of day, between empty and full", () => {
  const all = [...Object.values(rows.places).flatMap((place) => Object.values(place)), ...Object.values(rows.friday)];
  for (const row of all) assert.ok(row.length === 24 && row.every((share) => share >= 0 && share <= 100), String(row));
});
