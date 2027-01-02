import assert from "node:assert/strict";
import { test } from "node:test";
import { lifeOf, REST } from "./water-jet.ts";

test("fumes hang a fixed while, spray as long as it flies and then rests, longer from higher up", () => {
  const low = lifeOf({ at: [0, 0.5, 0], to: [2, 3, 0] }),
    high = lifeOf({ at: [0, 3, 0], to: [2, 3, 0] });
  assert.equal(lifeOf({ at: [0, 3, 0], to: [0, 1, 0], fume: true }), 2.6);
  assert.ok(low > REST && high > low);
});
