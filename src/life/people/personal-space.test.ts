import assert from "node:assert/strict";
import { test } from "node:test";
import { berth, WIDEST } from "./personal-space.ts";

test("people walk round somebody lying there with more room than a body is long from its middle; a zombie walks up to them", () => {
  const down = { walks: false, lies: true },
    stands = { walks: false, lies: false };
  assert.ok(berth(down, false) > 0.9 + 0.4 && berth(down, true) === berth(stands, true));
  for (const walks of [true, false])
    for (const lies of [true, false]) for (const ill of [true, false]) assert.ok(berth({ walks, lies }, ill) <= WIDEST);
});
