import assert from "node:assert/strict";
import { test } from "node:test";
import { usageLine, usageOf } from "./items-surfaces-usage.ts";

test("surface usage names real houses, rooms and item kinds from rows, and omits unknown ones", () => {
  const brick = usageOf("nordic brick");
  assert.ok(brick && brick.used > 0);
  assert.match(usageLine(brick), /Used by \d+ houses: /);
  const marble = usageOf("", "marble");
  assert.ok(marble && marble.used > 0);
  assert.match(usageLine(marble), /Used by \d+ rooms: /);
  const furniture = usageOf("furniture");
  assert.ok(furniture && furniture.used > 0);
  assert.match(usageLine(furniture), /Used by \d+ item kinds: /);
  assert.equal(usageOf("paving fans"), undefined);
});
