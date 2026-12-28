import assert from "node:assert/strict";
import { test } from "node:test";
import { climate, months, ottawaNow } from "./calendar.ts";

test("a warm wet Christmas shows rain on thin snow, not the usual white one", () => {
  const usual = climate(12),
    real = climate(12, { snowing: 0, rain: 0.35, cloud: 1, mist: 0, depth: 7, says: "Light Rain", degrees: 14.9 });
  assert.ok(usual.snow > 0.8 && usual.snowing > 0);
  assert.equal(real.snowing, 0);
  assert.equal(real.rain, 0.35);
  assert.ok(real.snow > 0.4 && real.snow < 0.7);
  assert.equal(real.bare, 1, "trees stay bare in December whatever the weather");
});
test("Now means Ottawa's clock, wherever the Mac is, in summer and winter time", () => {
  assert.deepEqual(ottawaNow(new Date("2026-12-24T03:30:00Z")), { month: 12, hour: 22.5 });
  assert.deepEqual(ottawaNow(new Date("2026-07-01T03:30:00Z")), { month: 6, hour: 23.5 });
});
test("no month has leaves and lying snow together", () => {
  for (const m of months) if (m.snow > 0.3) assert.ok(m.bare > 0.9, m.name);
});
test("bare trees never stand over July gardens: lawn, beds, boxes and vines turn with them", () => {
  for (const m of months)
    if (m.bare === 1) assert.ok(m.lawn >= 0.6 && m.beds === 1 && m.boxes === 1 && m.vines === 1, m.name);
  const { lawn, beds, boxes, vines } = climate(7);
  assert.deepEqual([lawn, beds, boxes, vines], [0, 0, 0, 0]);
});
test("rain at or below freezing covers the city with ice, warmer rain only wets it", () => {
  const live = { snowing: 0, rain: 0.4, cloud: 1, mist: 0, depth: 3, says: null };
  assert.equal(climate(1, { ...live, degrees: -1 }).ice, 1);
  assert.equal(climate(1, { ...live, degrees: 4 }).ice, 0);
  assert.equal(climate(1, { ...live, rain: 0, degrees: -10 }).ice, 0);
});
