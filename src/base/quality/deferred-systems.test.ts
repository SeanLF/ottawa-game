import assert from "node:assert/strict";
import { test } from "node:test";
import { heldSystems } from "./deferred-systems.ts";

test("a lean day holds less back, and a dream keeps the chalk marks", () => {
  assert.deepEqual(heldSystems(true, 0), ["beyond", "sights", "stuff", "canal", "rinks", "crowd", "wheels"]);
  assert.deepEqual(heldSystems(true, 0.5), ["beyond", "sights", "stuff", "drawn", "canal", "rinks", "crowd", "wheels"]);
  assert.deepEqual(heldSystems(false, 0), heldSystems(true, 1));
});
