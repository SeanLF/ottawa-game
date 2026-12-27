import assert from "node:assert/strict";
import { test } from "node:test";
import { pack as cars } from "./buses.ts";
import { dayFor } from "./days.ts";
import { placed } from "./place.ts";
import { Away, pack, pace, planes } from "./planes.ts";
import { read, weather } from "./weather.ts";

const middle = placed({ lng: -75.6967, lat: 45.42067 }),
  jet = {
    hex: "c00001",
    t: "A21N",
    category: "A3",
    alt_baro: 17150,
    alt_geom: 16700,
    gs: 268.4,
    track: 90,
    track_rate: 3,
    geom_rate: 3936,
    lat: 45.32,
    lon: -75.67,
    seen_pos: 0.1,
  };
test("a plane flying east moves east in metres", () => {
  const [[, kind, x, y, up, vx, vy, climb, turn]] = pack({ ac: [jet] }, 1, middle);
  assert.equal(kind, 0);
  assert.ok(Math.abs(vx - 268.4 * 0.514444) < 0.1 && Math.abs(vy) < 3 && Math.abs(climb - 20) < 0.1 && turn < 0);
  assert.ok(
    Math.abs((up ?? 0) - (16700 * 0.3048 + 34)) < 0.1 && Math.abs(x - 2000) < 200 && Math.abs(y + 11200) < 200,
    `${x} ${y} ${up}`,
  );
});
test("a parked plane has no height, a helicopter is left out, and nobody is named", () => {
  const rows = pack(
    {
      ac: [
        { ...jet, alt_baro: "ground", alt_geom: undefined, gs: 0, track: undefined },
        { ...jet, category: "A7" },
      ],
    },
    1,
    middle,
  );
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0][4], ...[rows[0][5], rows[0][6]].map(Math.abs)], [null, 0, 0]);
  assert.ok(!JSON.stringify(rows).includes("c00001"));
});
test("never more than one question in 15 seconds nor 500 a day", async () => {
  let now = 86400 * 20000;
  const times: number[] = [],
    ask = planes(
      async () => {
        times.push(now);
        return { ac: [] };
      },
      middle,
      () => now,
    );
  for (let k = 0; k < 86400; k += 1) {
    await ask();
    now += 1;
  }
  assert.ok(times.length < 500 && times.slice(1).every((t, k) => t - times[k] >= 15), `${times.length}`);
  assert.equal(pace(470), null);
});
test("five quiet minutes after too many questions, and old news is not called live", async () => {
  let now = 1e6,
    asked = 0,
    broken = false;
  const ask = planes(
    async () => {
      asked += 1;
      if (broken) throw new Away(429);
      return { ac: [jet] };
    },
    middle,
    () => now,
  );
  assert.ok((await ask()).live);
  broken = true;
  now += 20;
  await ask();
  for (let k = 0; k < 299; k += 1) {
    now += 1;
    await ask();
  }
  assert.equal(asked, 2);
  assert.ok(!(await ask()).live);
});
test("buses out of town and trips without a number are left out", () => {
  const bus = { trip_id: "9952110", lat: 45.42067, lon: -75.6967, updated_at: "2026-12-25T03:51:04+00:00" };
  assert.deepEqual(
    cars({ vehicles: [bus, { ...bus, trip_id: "x1" }, { ...bus, lat: 45.3 }] }, middle).map(([trip, x, y, at]) => [
      trip,
      Math.abs(x),
      Math.abs(y),
      at,
    ]),
    [[9952110, 0, 0, 1798170664]],
  );
});
test("the words of the weather service become snow, rain, mist and cloud", () => {
  for (const [says, want] of [
    ["Light Snow", [0.35, 0, 0, 1]],
    ["Heavy Snow Shower", [1, 0, 0, 1]],
    ["Freezing Drizzle", [0, 0.25, 0, 1]],
    ["Fog", [0, 0, 1, 1]],
    ["Mainly Sunny", [0, 0, 0, 0.2]],
    ["Mostly Cloudy", [0, 0, 0, 0.75]],
    [null, [0, 0, 0, 0.4]],
  ] as const)
    assert.deepEqual(Object.values(read(says)), want, String(says));
});
test("without an answer from the snow gauge the daily report counts", async () => {
  const now = {
    properties: { currentConditions: { condition: { en: "Cloudy" }, temperature: { value: { en: -3 } } } },
  };
  const sky = await weather(async (url) => {
    if (url.includes("swob")) throw new Error("away");
    return url.includes("climate-daily")
      ? { features: [{ properties: { SNOW_ON_GROUND: null } }, { properties: { SNOW_ON_GROUND: 12 } }] }
      : now;
  });
  assert.deepEqual([sky.depth, sky.degrees, sky.says], [12, -3, "Cloudy"]);
});
test("on a day without a timetable the same day of the week before it is driven", () => {
  const files = ["2026-12-24.json", "2026-12-25.json", "2026-12-31.json"];
  assert.equal(dayFor(files, new Date("2026-12-25T03:51:00Z")), "2026-12-24.json");
  assert.equal(dayFor(files, new Date("2027-01-08T17:00:00Z")), "2026-12-25.json");
});
