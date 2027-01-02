import assert from "node:assert/strict";
import { test } from "node:test";
import raw from "./car-collisions.json" with { type: "json" };
import { sitsFor } from "./rail-return.ts";

test("whoever was hit sits for some seconds, each driver his own number of them", () => {
  const [least, most] = raw.returns.sits,
    waits = Array.from({ length: 4096 }, (_, own) => sitsFor(own));
  for (const wait of waits) assert.ok(wait >= least && wait <= most, `${wait}`);
  assert.ok(new Set(waits.map((wait) => wait.toFixed(2))).size > 300);
});
