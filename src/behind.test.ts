import assert from "node:assert/strict";
import { test } from "node:test";
import { behind } from "./behind.ts";

const share = (cost: number): { opening: number; share: number } => {
  const city = behind();
  let now = 0, spent = 0, opening = -1;
  city.rests(now, false);
  while (now < 20_000) { if (city.rests(now, true)) { now += 16; continue; } if (opening < 0) opening = now; city.took(now, cost); now += cost; spent += cost; }
  return { opening, share: spent / now };
};
test("a slow tablet keeps most of its time for the menu", () => { assert.ok(share(160).share < 0.16, `${share(160).share}`); });
test("the menu opens before the city takes its first turn", () => { assert.ok(share(160).opening >= 480); });
test("the open city never waits", () => { const city = behind(); city.took(0, 160); assert.equal(city.rests(16, false), false); });
