import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { pastHour, secondOf } from "./clock.ts";
import { heardAt } from "./hearing.ts";
import rows from "./shows.json" with { type: "json" };
import { FADES, LASTS, placeOf, PLANES, whereIs } from "./snowbirds.ts";

const STEP = 0.25,
  times = Array.from({ length: LASTS / STEP }, (_, k) => k * STEP),
  nine = [...Array(PLANES).keys()],
  flown = times.map((t) => nine.map((p) => placeOf(p, t)));
/** Over the sea; the Peace Tower ends 92 m higher. */
const STREET = 80,
  LOW = 150;
test("the Snowbirds stay over 150 m and never touch each other", () => {
  flown.forEach((all, k) =>
    all.forEach(({ at }, p) => {
      assert.ok(at.z - STREET > LOW, `plane ${p + 1} at ${times[k]} s: ${(at.z - STREET).toFixed(0)} m`);
      for (let q = 0; q < p; q += 1)
        assert.ok(
          at.distanceTo(all[q].at) > 11.2,
          `planes ${q + 1} and ${p + 1} at ${times[k]} s: ${at.distanceTo(all[q].at).toFixed(1)} m`,
        );
    }),
  );
});
test("they fly as fast as such a plane can, nose ahead, and lean without a jerk", () => {
  for (const p of nine)
    for (let k = 1; k < times.length; k += 1) {
      const a = flown[k - 1][p],
        b = flown[k][p],
        way = b.at.clone().sub(a.at),
        speed = way.length() / STEP;
      assert.ok(speed > 60 && speed < 215, `plane ${p + 1} at ${times[k]} s: ${speed.toFixed(0)} m/s`);
      assert.ok(way.normalize().dot(b.ahead) > 0.93, `plane ${p + 1} slides at ${times[k]} s`);
      assert.ok(a.up.angleTo(b.up) / STEP < 4.2, `plane ${p + 1} jerks at ${times[k]} s`);
      assert.ok(Math.abs(b.up.dot(b.ahead)) < 1e-6);
    }
});
test("two of them cross before the Hill, and at the end nine trails go apart", () => {
  const hill = new Vector3(-142, 353, 80),
    meet = Math.min(
      ...times
        .map((_, k) => flown[k][7].at.distanceTo(flown[k][8].at))
        .filter((_, k) => times[k] > 145 && times[k] < 165),
    );
  assert.ok(meet < 90);
  assert.ok(flown[times.indexOf(155)].slice(7).every(({ at }) => at.distanceTo(hill) < 260));
  const end = flown[times.indexOf(255)];
  assert.ok(end.every(({ smoke }) => smoke));
  for (const p of nine) for (const q of nine) if (p !== q) assert.ok(end[p].at.distanceTo(end[q].at) > 500);
});
test("the show runs by the clock, and from when he comes if his hour stands still", () => {
  const { snowbirds: show } = rows,
    noon = { month: 7, day: 1, hour: 13, now: true };
  assert.equal(show.lasts, LASTS + FADES);
  assert.equal(secondOf(show, noon, 0, 95), 95);
  assert.equal(secondOf(show, { ...noon, hour: 13.5 }, 0, 1800), null);
  assert.equal(secondOf(show, { ...noon, day: 2 }, 0, 95), null);
  assert.equal(secondOf(show, { ...noon, now: false }, 12, 95), 12);
  assert.equal(secondOf(show, { ...noon, now: false, hour: 12 }, 12, 95), null);
  assert.equal(pastHour(new Date("2026-07-01T17:01:35Z")), 95);
});
test("their sound comes as late as it is far", () => {
  const ear = new Vector3(-142, 353, 82);
  for (const t of [20, 60, 155]) {
    const { from, far } = heardAt((s) => whereIs(0, s), t, ear);
    assert.ok(Math.abs(t - from - far / 343) < 0.02);
  }
});
