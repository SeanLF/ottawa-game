import assert from "node:assert/strict";
import { test } from "node:test";
import { drawsAt, kindAt, table, type When, within } from "./crowd-types.ts";
import { fits, party, ROWS } from "./habits.ts";

const HILL = { x: -200, y: 370 },
  SPARKS = { x: -200, y: 60 },
  lunch: When = { month: 7, hour: 12.5, kind: "work", past: false };
const shareOf = (of: string, { x, y }: { x: number; y: number }, when: When): number => {
  let n = 0;
  for (let k = 0; k < 400; k += 1) if (kindAt(x, y, when, k / 400) === of) n += 1;
  return n / 400;
};
test("office people are out downtown at lunch on working days, not on Sunday and not in the evening", () => {
  assert.ok(shareOf("office", SPARKS, lunch) > 0.5);
  assert.equal(shareOf("office", SPARKS, { ...lunch, kind: "sunday" }), 0);
  assert.equal(shareOf("office", SPARKS, { ...lunch, hour: 21 }), 0);
});
test("tourists come to the Hill, many in July and few in January, and none in the 1890s", () => {
  const july = shareOf("tourists", HILL, { ...lunch, kind: "saturday" }),
    january = shareOf("tourists", HILL, { ...lunch, kind: "saturday", month: 1 });
  assert.ok(july > 0.4 && january > 0 && january < 0.2, `${july} ${january}`);
  assert.equal(shareOf("tourists", HILL, { ...lunch, past: true }), 0);
  assert.equal(shareOf("tourists", SPARKS, lunch), 0);
});
test("the Hill draws people although nobody lives there: many in July, some in January, none at night", () => {
  const at = (month: number, hour: number) => drawsAt(HILL.x, HILL.y, { month, hour, kind: "sunday", past: false });
  assert.ok(
    at(7, 14) > 0.6 && at(7, 14) * 116 < 90,
    "its paths hold 116 people at a draw of 1, and 90 is what a frame can bear",
  );
  assert.ok(at(12, 14) > 0.5 && at(1, 14) > 0.15 && at(1, 14) < 0.5 && at(7, 23) === 0);
});
test("every place somebody is sent to exists, and no hour of any evening asks for more people than there are", () => {
  for (const k of table.kinds) for (const name of k.at) assert.ok(table.places[name], name);
  for (const ring of Object.values(table.places)) {
    const x = ring.filter((_, k) => !(k % 2)),
      y = ring.filter((_, k) => k % 2);
    for (let a = 0; a < 6; a += 1)
      for (let evening = 0; evening < 7; evening += 1)
        for (let hour = 0; hour < 24; hour += 0.5) {
          const at = { x: x[0] + (x[2] - x[0]) * (a / 6), y: y[0] + (y[2] - y[0]) * (a / 6) };
          let all = 0;
          for (const k of table.kinds)
            if (k.at.some((n) => within(table.places[n], at.x, at.y)) && (!k.evenings || k.evenings.includes(evening)))
              all += k.hours.find(([from, to]) => hour >= from && hour < to)?.[2] ?? 0;
          assert.ok(all <= 1 + 1e-9, `${hour} ${all}`);
        }
  }
});
test("whichever kind it is, somebody walks and somebody stands in every hour and any weather", () => {
  for (const { of, hours, past } of table.kinds)
    for (const [from, to] of hours)
      for (let hour = from; hour < to; hour += 0.25)
        for (const chill of [0, 1])
          for (const rain of [0, 1])
            for (const stand of [true, false])
              for (const old of past ? [false, true] : [false]) {
                const air = { hour, chill, rain, of, past: old };
                assert.ok(
                  ROWS.some((r) => (r.stand ?? false) === stand && fits(r, air)),
                  `${of} ${hour} ${stand}`,
                );
                assert.ok(party(stand, air, () => 0.5).members.length);
              }
});
