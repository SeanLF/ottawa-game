import assert from "node:assert/strict";
import { test } from "node:test";
import { behind } from "./paused-rendering.ts";

const share = (cost: number): { opening: number; share: number } => {
  const city = behind();
  let now = 0,
    spent = 0,
    opening = -1;
  city.rests(now, false);
  while (now < 20_000) {
    if (city.rests(now, true)) {
      now += 16;
      continue;
    }
    if (opening < 0) opening = now;
    city.took(now, cost);
    now += cost;
    spent += cost;
  }
  return { opening, share: spent / now };
};
test("a slow tablet keeps most of its time for the menu", () => {
  assert.ok(share(160).share < 0.16, `${share(160).share}`);
});
test("the menu opens before the city takes its first turn", () => {
  assert.ok(share(160).opening >= 480);
});
test("the open city never waits", () => {
  const city = behind();
  city.took(0, 160);
  assert.equal(city.rests(16, false), false);
});
test("behind the menu with its picture the city stands still, until something about it is changed", () => {
  const city = behind(),
    turns = (from: number, to: number): number => {
      let n = 0;
      for (let t = from; t < to; t += 16)
        if (!city.rests(t, true, true)) {
          n += 1;
          city.took(t, 20);
        }
      return n;
    };
  city.rests(0, false);
  assert.equal(turns(16, 10_000), 0);
  city.stirs(10_000);
  assert.ok(turns(10_000, 14_000) > 10);
  assert.equal(turns(14_100, 20_000), 0);
});
