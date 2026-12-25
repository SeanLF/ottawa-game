import assert from "node:assert/strict";
import { test } from "node:test";
import { bill, BLANK, charged, owed, type Sheet } from "./charges.ts";
import { again, gives } from "./law.ts";

const did = (...all: (keyof typeof gives)[]): Sheet => all.reduce(charged, BLANK);
test("the bill names each deed once with how often, and its sum is what the lines add up to", () => {
  const rows = bill(did("ran", "ran", "ride"), gives), sum = (v: string) => Number(v.replace("−", "-").replace(/[$,]/g, ""));
  assert.equal(rows.filter((r) => r.says.startsWith(gives.ran.charge)).length, 1);
  assert.ok(rows[0].says.endsWith("× 2"));
  assert.equal(sum(rows.at(-1)!.value), rows.slice(0, -1).reduce((n, r) => n + sum(r.value), 0));
});
test("a long night still fits on the screen, and a clean sheet costs nothing", () => {
  const all = did(...(Object.keys(gives) as (keyof typeof gives)[]));
  assert.ok(bill(all, gives).length <= 8);
  assert.equal(bill(all, gives)[0].says, gives.memorial.charge);
  assert.deepEqual(bill(BLANK, gives), []);
});
test("running somebody over is worse than taking a bike, a shot is worse than both, and a habit costs more each time", () => {
  assert.ok(gives.ran.fine > gives.ride.fine * 10 && gives.shot.fine > gives.ran.fine && gives.mountie.fine > gives.shot.fine);
  const prices = [1, 2, 3].map((n) => owed(gives.ran.fine, n, again));
  assert.ok(prices[1] - prices[0] > prices[0] && prices[2] - prices[1] > prices[1] - prices[0]);
});
