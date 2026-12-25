import assert from "node:assert/strict";
import { test } from "node:test";
import { bill, BLANK, charged, due, owed, type Sheet } from "./charges.ts";
import { again, gives, insurance } from "./law.ts";

const did = (...all: (keyof typeof gives)[]): Sheet => all.reduce(charged, BLANK);
test("the bill names each deed once with how often, and its sum is what the lines add up to", () => {
  const rows = bill(did("ran", "ran", "ride"), gives, again, insurance).filter((r) => !r.aside), sum = (v: string) => Number(v.replace("−", "-").replace(/[$,]/g, ""));
  assert.equal(rows.filter((r) => r.says.startsWith(gives.ran.charge)).length, 1);
  assert.ok(rows.find((r) => r.says.startsWith(gives.ran.charge))?.says.endsWith("× 2"));
  assert.equal(sum(rows.at(-1)!.value), rows.slice(0, -1).reduce((n, r) => n + sum(r.value), 0));
});
test("a long night still fits on the screen, and a clean sheet costs nothing", () => {
  const all = did(...(Object.keys(gives) as (keyof typeof gives)[]));
  assert.ok(bill(all, gives, again, insurance).length <= 9);
  assert.equal(bill(all, gives)[0].says, gives.memorial.charge);
  assert.deepEqual(bill(BLANK, gives), []);
});
test("running somebody over is worse than taking a bike, a shot is worse than both, and a habit costs more each time", () => {
  assert.ok(gives.ran.fine > gives.ride.fine * 10 && gives.shot.fine > gives.ran.fine && gives.mountie.fine > gives.shot.fine);
  const prices = [1, 2, 3].map((n) => owed(gives.ran.fine, n, again));
  assert.ok(prices[1] - prices[0] > prices[0] && prices[2] - prices[1] > prices[1] - prices[0]);
});
test("the insurance pays a bent car and the first accident with a person, and never a shot, a blow or a hurt Mountie", () => {
  assert.equal(due(did("crash", "crash"), gives, again), 0);
  assert.equal(due(did("ran"), gives, again), 0);
  assert.ok(due(did("ran", "ran"), gives, again) >= gives.ran.fine);
  for (const what of ["shot", "blow", "mountie"] as const) assert.equal(due(did(what), gives, again), gives[what].fine);
});
test("who only bent a car hears no remark, who shot somebody hears one under the sum, and at the War Memorial nobody jokes", () => {
  const rows = (...all: Parameters<typeof did>) => bill(did(...all), gives, again, insurance);
  assert.ok(rows("crash").every((r) => !r.aside) && rows("crash").at(-1)?.value === "$0");
  assert.ok(rows("shot").at(-1)?.aside);
  assert.ok(rows("shot", "memorial").every((r) => !r.aside));
});
test("saying sorry takes a little off, once, and never makes money", () => {
  const last = (sorry: boolean, ...all: Parameters<typeof did>) => bill(did(...all), gives, again, insurance, sorry).filter((r) => !r.aside).at(-1)?.value;
  assert.notEqual(last(true, "ride"), last(false, "ride"));
  assert.equal(last(true, "crash"), "$0");
});
test("in the 1890s the same bill is in the dollars of that time", () => {
  const values = (old: boolean) => bill(charged(BLANK, "ran"), gives, again, insurance, false, old).filter((r) => !r.aside).map((r) => r.value);
  assert.equal(values(true).length, values(false).length);
  assert.notDeepEqual(values(true), values(false));
});
test("every line of the receipt stands there in both languages", () => {
  const all = (Object.keys(gives) as (keyof typeof gives)[]).reduce(charged, charged(BLANK, "ran"));
  assert.ok(bill(all, gives, again, insurance, true).filter((r) => !r.aside).every((r) => r.dit));
});
